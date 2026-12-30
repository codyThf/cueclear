/**
 * CueKit Deterministic Clearance Engine (WWAW MVP Profile 0.3).
 *
 * Zero-dependency ES module shared by browsers and Node 22.
 * Code decides split completeness, Most-Favored-Nation (MFN) parity,
 * clause conflicts, sealed budget fit, and Web Crypto ECDSA P-256 / SHA-256
 * E&O Clearance Packets. Language models never invent fees, splits, or verdicts.
 */

export const USAGE_TIERS = {
  festival_doc: {
    id: "festival_doc",
    label: "Festival & Documentary",
    multiplier: 1.0,
    summary: "Film festivals, public broadcast, non-commercial documentary release",
  },
  indie_film: {
    id: "indie_film",
    label: "Indie Feature / Streaming",
    multiplier: 1.5,
    summary: "Theatrical indie release and SVOD/TVOD streaming platforms",
  },
  podcast_series: {
    id: "podcast_series",
    label: "Podcast / Audio Series",
    multiplier: 0.85,
    summary: "Episodic podcast distribution across RSS and streaming apps",
  },
  indie_game: {
    id: "indie_game",
    label: "Indie Video Game",
    multiplier: 1.35,
    summary: "In-game soundtrack and launch trailer on PC & console storefronts",
  },
  commercial_ad: {
    id: "commercial_ad",
    label: "Commercial / Brand Spot",
    multiplier: 2.4,
    summary: "Paid commercial advertising across web, social, or broadcast",
  },
};

export const DURATION_MULTIPLIERS = {
  15: 0.7,
  30: 0.9,
  45: 1.0,
  60: 1.4,
};

export const TERRITORY_MULTIPLIERS = {
  worldwide: { id: "worldwide", label: "Worldwide", multiplier: 1.0 },
  north_america: { id: "north_america", label: "North America", multiplier: 0.85 },
  eu_uk: { id: "eu_uk", label: "EU + UK", multiplier: 0.85 },
  apac: { id: "apac", label: "Asia-Pacific", multiplier: 0.85 },
};

export const TERM_MULTIPLIERS = {
  2: { years: 2, label: "2 Years", multiplier: 0.9 },
  3: { years: 3, label: "3 Years", multiplier: 1.0 },
  5: { years: 5, label: "5 Years", multiplier: 1.2 },
  10: { years: 10, label: "10 Years / Perpetual Fest", multiplier: 1.45 },
};

/**
 * Deterministic canonical JSON serializer with sorted object keys.
 */
export function canonicalJson(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  const keys = Object.keys(value).sort();
  const pairs = [];
  for (const key of keys) {
    if (value[key] === undefined) {
      continue;
    }
    pairs.push(`${JSON.stringify(key)}:${canonicalJson(value[key])}`);
  }
  return `{${pairs.join(",")}}`;
}

/**
 * Compute lowercase hex SHA-256 digest of a UTF-8 string using Web Crypto.
 */
export async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(String(input));
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Base64url helpers for ECDSA P-256 signatures.
 */
export function bytesToBase64Url(bytes) {
  let binary = "";
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function base64UrlToBytes(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * Generate an ephemeral browser/session ECDSA P-256 keypair for sealing E&O packets.
 */
export async function generateSigningKeyPair() {
  const keyPair = await globalThis.crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const publicJwk = await globalThis.crypto.subtle.exportKey("jwk", keyPair.publicKey);
  return {
    privateKey: keyPair.privateKey,
    publicKey: keyPair.publicKey,
    publicJwk,
  };
}

/**
 * Sign a canonical Clearance Packet payload using ECDSA P-256 + SHA-256.
 */
export async function signClearancePacket(payload, keyPair) {
  const activeKeys = keyPair || await generateSigningKeyPair();
  const canonical = canonicalJson(payload);
  const payloadHash = await sha256Hex(canonical);
  const sigBuffer = await globalThis.crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    activeKeys.privateKey,
    new TextEncoder().encode(canonical),
  );
  return {
    schema: "cueclear-eo-packet/v1",
    payload,
    integrity: {
      algorithm: "ECDSA-P256-SHA256",
      payloadHash,
      signature: bytesToBase64Url(new Uint8Array(sigBuffer)),
      publicJwk: activeKeys.publicJwk,
    },
  };
}

/**
 * Build a sanitized cross-origin clearance request under 140 characters.
 * Strictly strips confidential Production Vault fields (budget cap, script, email).
 */
export function buildSanitizedBrief(request) {
  const tier = USAGE_TIERS[request.usageTier]?.id || "festival_doc";
  const dur = Number(request.durationSec) || 45;
  const terr = TERRITORY_MULTIPLIERS[request.territory]?.id || "worldwide";
  const term = Number(request.termYears) || 3;
  const aiFlag = request.aiTrainingAllowed ? "ai-train:yes" : "no-ai-train";
  const idPart = request.isrc || request.iswc || request.trackId;
  const briefText = `Quote ${request.trackId} (${idPart}): ${tier}, ${dur}s, ${terr}, ${term}y, ${aiFlag}.`;
  return {
    briefText,
    charCount: briefText.length,
    withinConsentLimit: briefText.length <= 140,
    strippedFields: [
      "projectTitle",
      "scriptNotes",
      "sealedBudgetCapUsd",
      "producerEntity",
      "producerEmail",
    ],
  };
}

/**
 * Fail-closed egress scanner ensuring zero sealed vault strings appear in outbound text.
 */
export function detectVaultLeak(outboundText, vault) {
  const haystack = String(outboundText || "").toLowerCase();
  const leaks = [];
  if (!vault) {
    return { leaked: false, leaks };
  }
  const checks = [
    ["projectTitle", vault.projectTitle],
    ["scriptNotes", vault.scriptNotes],
    ["producerEmail", vault.producerEmail],
    ["producerEntity", vault.producerEntity],
  ];
  for (const [field, value] of checks) {
    const trimmed = String(value || "").trim().toLowerCase();
    if (trimmed.length >= 4 && haystack.includes(trimmed)) {
      leaks.push(field);
    }
  }
  if (typeof vault.sealedBudgetCapUsd === "number" && Number.isFinite(vault.sealedBudgetCapUsd)) {
    const capStr = String(vault.sealedBudgetCapUsd);
    if (haystack.includes(`$${capStr}`) || haystack.includes(`budget ${capStr}`) || haystack.includes(`cap ${capStr}`)) {
      leaks.push("sealedBudgetCapUsd");
    }
  }
  return {
    leaked: leaks.length > 0,
    leaks,
  };
}

/**
 * Round to nearest $5 USD for clean studio rate cards.
 */
function roundRate(amount) {
  return Math.max(50, Math.round(amount / 5) * 5);
}

/**
 * Deterministic Master Recording (℗) quote calculation on a label catalog item.
 */
export function computeMasterQuote(track, req) {
  const tier = USAGE_TIERS[req.usageTier];
  const durMult = DURATION_MULTIPLIERS[Number(req.durationSec)];
  const terr = TERRITORY_MULTIPLIERS[req.territory];
  const term = TERM_MULTIPLIERS[Number(req.termYears)];

  if (!track) {
    return { ok: false, reason: "Master track ID not found in label catalog." };
  }
  if (!tier) {
    return { ok: false, reason: `Unsupported usageTier "${req.usageTier}".` };
  }
  if (!durMult) {
    return { ok: false, reason: `Unsupported durationSec "${req.durationSec}". Allowed: 15, 30, 45, 60.` };
  }
  if (!terr) {
    return { ok: false, reason: `Unsupported territory "${req.territory}".` };
  }
  if (!term) {
    return { ok: false, reason: `Unsupported termYears "${req.termYears}". Allowed: 2, 3, 5, 10.` };
  }

  const exclusions = [];
  if (Array.isArray(track.excludedUsageTiers) && track.excludedUsageTiers.includes(tier.id)) {
    exclusions.push({
      side: "master",
      clauseId: track.exclusionClauses?.[tier.id]?.id || "HT-EX-TIER",
      verbatim: track.exclusionClauses?.[tier.id]?.verbatim
        || `Master recording ${track.isrc} is excluded from ${tier.label} licensing.`,
    });
  }
  if (Array.isArray(track.excludedTerritories) && track.excludedTerritories.includes(terr.id)) {
    exclusions.push({
      side: "master",
      clauseId: track.exclusionClauses?.[terr.id]?.id || "HT-EX-TERR",
      verbatim: track.exclusionClauses?.[terr.id]?.verbatim
        || `Master recording ${track.isrc} is restricted in territory ${terr.label}.`,
    });
  }
  if (req.aiTrainingAllowed && track.noAiTrainingClause) {
    exclusions.push({
      side: "master",
      clauseId: track.noAiTrainingClause.id,
      verbatim: track.noAiTrainingClause.verbatim,
    });
  }

  const rawFee = track.baseMasterFeeUsd * tier.multiplier * durMult * terr.multiplier * term.multiplier;
  const feeUsd = roundRate(rawFee);
  const stemsFeeUsd = req.includeStems ? (track.stemsSurchargeUsd || 0) : 0;

  return {
    ok: true,
    side: "master",
    rightsHolder: track.labelName || "Harbor Tape Records",
    trackId: track.trackId,
    title: track.title,
    artist: track.artist,
    isrc: track.isrc,
    controlledPct: track.masterControlPct ?? 100,
    usageTier: tier.id,
    durationSec: Number(req.durationSec),
    territory: terr.id,
    termYears: Number(req.termYears),
    feeUsd,
    stemsAvailable: Boolean(track.stemsAvailable),
    stemsFeeUsd,
    totalMasterQuotedUsd: feeUsd + stemsFeeUsd,
    mfnRequired: Boolean(track.mfnRequired),
    optionWindowDays: track.optionWindowDays || 14,
    excluded: exclusions.length > 0,
    exclusions,
    clauseCitations: track.mandatoryClauses || [],
  };
}

/**
 * Deterministic Composition / Publishing (©) quote & split-sheet audit.
 */
export function computeSyncQuote(work, req) {
  const tier = USAGE_TIERS[req.usageTier];
  const durMult = DURATION_MULTIPLIERS[Number(req.durationSec)];
  const terr = TERRITORY_MULTIPLIERS[req.territory];
  const term = TERM_MULTIPLIERS[Number(req.termYears)];

  if (!work) {
    return { ok: false, reason: "Composition work ID not found in publishing registry." };
  }
  if (!tier) {
    return { ok: false, reason: `Unsupported usageTier "${req.usageTier}".` };
  }
  if (!durMult) {
    return { ok: false, reason: `Unsupported durationSec "${req.durationSec}". Allowed: 15, 30, 45, 60.` };
  }
  if (!terr) {
    return { ok: false, reason: `Unsupported territory "${req.territory}".` };
  }
  if (!term) {
    return { ok: false, reason: `Unsupported termYears "${req.termYears}". Allowed: 2, 3, 5, 10.` };
  }

  const splits = Array.isArray(work.splits) ? work.splits : [];
  let controlledPct = 0;
  let totalListedPct = 0;
  const unrepresentedWriters = [];
  for (const s of splits) {
    totalListedPct += s.sharePct;
    if (s.representedByPublisher) {
      controlledPct += s.sharePct;
    } else {
      unrepresentedWriters.push({
        writer: s.writer,
        sharePct: s.sharePct,
        administrator: s.administrator || "External / Unrepresented",
      });
    }
  }
  const uncoveredPct = Math.max(0, 100 - controlledPct);

  const exclusions = [];
  if (Array.isArray(work.excludedUsageTiers) && work.excludedUsageTiers.includes(tier.id)) {
    exclusions.push({
      side: "publishing",
      clauseId: work.exclusionClauses?.[tier.id]?.id || "CW-EX-TIER",
      verbatim: work.exclusionClauses?.[tier.id]?.verbatim
        || `Composition ${work.iswc} prohibits ${tier.label} synchronization.`,
    });
  }
  if (Array.isArray(work.excludedTerritories) && work.excludedTerritories.includes(terr.id)) {
    exclusions.push({
      side: "publishing",
      clauseId: work.exclusionClauses?.[terr.id]?.id || "CW-EX-TERR",
      verbatim: work.exclusionClauses?.[terr.id]?.verbatim
        || `Composition ${work.iswc} excludes territory ${terr.label}.`,
    });
  }
  if (req.aiTrainingAllowed && work.noAiTrainingClause) {
    exclusions.push({
      side: "publishing",
      clauseId: work.noAiTrainingClause.id,
      verbatim: work.noAiTrainingClause.verbatim,
    });
  }

  const rawFull100Fee = work.baseSyncFee100PctUsd * tier.multiplier * durMult * terr.multiplier * term.multiplier;
  const fee100PctUsd = roundRate(rawFull100Fee);
  const publisherProRataUsd = Math.round((fee100PctUsd * controlledPct) / 100);

  return {
    ok: true,
    side: "publishing",
    rightsHolder: work.publisherName || "Cedar & Wire Publishing",
    trackId: work.trackId,
    title: work.title,
    iswc: work.iswc,
    usageTier: tier.id,
    durationSec: Number(req.durationSec),
    territory: terr.id,
    termYears: Number(req.termYears),
    fee100PctUsd,
    publisherProRataUsd,
    controlledPct,
    uncoveredPct,
    totalListedPct,
    splitsComplete: controlledPct === 100 && totalListedPct === 100,
    splits,
    unrepresentedWriters,
    mfnRequired: Boolean(work.mfnRequired),
    optionWindowDays: work.optionWindowDays || 14,
    excluded: exclusions.length > 0,
    exclusions,
    clauseCitations: work.mandatoryClauses || [],
  };
}

/**
 * Deterministic Two-Origin Reconciliation Engine.
 * Combines Master (℗) + Composition (©) quotes with MFN parity, 100%-split check,
 * verbatim clause conflict checks, and browser-local sealed budget evaluation.
 */
export function reconcileClearance({
  request,
  masterQuote,
  syncQuote,
  sealedBudgetCapUsd = null,
  masterDigest = null,
  syncDigest = null,
  includeBudgetNumbers = true,
}) {
  if (!masterQuote?.ok || !syncQuote?.ok) {
    return {
      ok: false,
      verdict: "ERROR_INCOMPLETE_QUOTES",
      reason: !masterQuote?.ok
        ? (masterQuote?.reason || "Missing valid Master quote.")
        : (syncQuote?.reason || "Missing valid Publishing quote."),
    };
  }

  const conflicts = [
    ...(masterQuote.exclusions || []),
    ...(syncQuote.exclusions || []),
  ];

  const mfnApplies = Boolean(masterQuote.mfnRequired || syncQuote.mfnRequired);
  const baseMasterFeeUsd = masterQuote.feeUsd;
  const baseSync100FeeUsd = syncQuote.fee100PctUsd;
  const mfnParityFloorUsd = mfnApplies ? Math.max(baseMasterFeeUsd, baseSync100FeeUsd) : null;

  const effectiveMasterFeeUsd = mfnApplies ? mfnParityFloorUsd : baseMasterFeeUsd;
  const effectiveSync100FeeUsd = mfnApplies ? mfnParityFloorUsd : baseSync100FeeUsd;
  const stemsFeeUsd = masterQuote.stemsFeeUsd || 0;

  const masterMfnAdjustmentUsd = effectiveMasterFeeUsd - baseMasterFeeUsd;
  const syncMfnAdjustmentUsd = effectiveSync100FeeUsd - baseSync100FeeUsd;
  const totalBeforeMfnUsd = baseMasterFeeUsd + baseSync100FeeUsd + stemsFeeUsd;
  const totalEffectiveUsd = effectiveMasterFeeUsd + effectiveSync100FeeUsd + stemsFeeUsd;

  const splitsComplete = Boolean(syncQuote.splitsComplete && (masterQuote.controlledPct ?? 100) === 100);
  const hasCap = typeof sealedBudgetCapUsd === "number" && Number.isFinite(sealedBudgetCapUsd) && sealedBudgetCapUsd > 0;
  const withinBudget = hasCap ? totalEffectiveUsd <= sealedBudgetCapUsd : true;
  const budgetDeltaUsd = hasCap ? sealedBudgetCapUsd - totalEffectiveUsd : null;

  let verdict = "CLEARED_FOR_HOLD";
  let headline = "Cleared for 14-day two-origin option hold";
  let recommendation = "Both Master (℗ 100%) and Composition (© 100%) clear with MFN parity verified. Ready for origin-isolated option holds and E&O packet sealing.";

  if (conflicts.length > 0) {
    verdict = "BLOCKED_CLAUSE_CONFLICT";
    headline = `Blocked: ${conflicts[0].clauseId} exclusion conflict`;
    recommendation = `Published rights clause ${conflicts[0].clauseId} prohibits this usage or territory. Switch usage tier/territory or pick an alternate track.`;
  } else if (!splitsComplete) {
    verdict = "BLOCKED_INCOMPLETE_SPLIT";
    headline = `Blocked: ${syncQuote.uncoveredPct}% composition split uncleared (E&O risk)`;
    const missing = (syncQuote.unrepresentedWriters || [])
      .map((w) => `${w.writer} (${w.sharePct}% via ${w.administrator})`)
      .join(", ");
    recommendation = `Publishing covers only ${syncQuote.controlledPct}% of © rights. Do not distribute without clearing remaining ${syncQuote.uncoveredPct}%: ${missing}.`;
  } else if (!withinBudget) {
    verdict = "OVER_SEALED_BUDGET";
    headline = `Over sealed local budget by $${Math.abs(budgetDeltaUsd)} (cap kept private)`;
    recommendation = `Total MFN fee ($${totalEffectiveUsd}) exceeds your private browser-local cap. Neither rights holder saw your cap. Try shortening cue duration (e.g. 30s) or narrowing territory.`;
  } else if (masterMfnAdjustmentUsd > 0 || syncMfnAdjustmentUsd > 0) {
    headline = `Cleared with MFN parity adjustment (+$${masterMfnAdjustmentUsd + syncMfnAdjustmentUsd})`;
  }

  return {
    ok: true,
    verdict,
    clearable: verdict === "CLEARED_FOR_HOLD",
    headline,
    recommendation,
    trackId: masterQuote.trackId,
    title: masterQuote.title,
    isrc: masterQuote.isrc,
    iswc: syncQuote.iswc,
    request: {
      usageTier: request.usageTier,
      durationSec: Number(request.durationSec),
      territory: request.territory,
      termYears: Number(request.termYears),
      aiTrainingAllowed: Boolean(request.aiTrainingAllowed),
      includeStems: Boolean(request.includeStems),
    },
    mfn: {
      applied: mfnApplies,
      parityFloorUsd: mfnParityFloorUsd,
      baseMasterFeeUsd,
      baseSync100FeeUsd,
      effectiveMasterFeeUsd,
      effectiveSync100FeeUsd,
      masterAdjustmentUsd: masterMfnAdjustmentUsd,
      syncAdjustmentUsd: syncMfnAdjustmentUsd,
      stemsFeeUsd,
      totalBeforeMfnUsd,
      totalEffectiveUsd,
    },
    splits: {
      masterControlledPct: masterQuote.controlledPct ?? 100,
      publishingControlledPct: syncQuote.controlledPct,
      uncoveredPct: syncQuote.uncoveredPct,
      complete: splitsComplete,
      writers: syncQuote.splits,
      unrepresentedWriters: syncQuote.unrepresentedWriters,
    },
    conflicts,
    budget: {
      evaluatedLocally: hasCap,
      withinBudget,
      sealedBudgetCapUsd: includeBudgetNumbers && hasCap ? sealedBudgetCapUsd : null,
      headroomOrOverrunUsd: includeBudgetNumbers ? budgetDeltaUsd : null,
      leakedToPeers: false,
    },
    artifactDigests: {
      masterCatalogSha256: masterDigest || null,
      syncCatalogSha256: syncDigest || null,
    },
  };
}
