/**
 * CueClear Desk — Music Supervisor's Federated Clearance Studio (Origin A Hub).
 *
 * Single shared App.page powers BOTH the 10-second Zero-Key Cross-Origin Studio
 * and the WWAW MVP Profile 0.3 Multi-Agent Runtime (website_* tools).
 */
import {
  TERRITORY_MULTIPLIERS,
  TERM_MULTIPLIERS,
  USAGE_TIERS,
  buildSanitizedBrief,
  computeMasterQuote,
  computeSyncQuote,
  detectVaultLeak,
  generateSigningKeyPair,
  reconcileClearance,
  signClearancePacket,
} from "./cuekit/clearance-engine.js";
import {
  registerCueClearReceiptElement,
  verifyClearancePacket,
} from "./cuekit/clearance-verifier.js";
import { AudioPreviewer } from "./audio-preview.js";
import {
  PEER_ENDPOINTS,
  executeLivePeerHold,
  fetchLivePeerQuote,
} from "./peer-client.js";

/**
 * Curated 4-track showcase directory with scenario presets.
 * Live cross-origin quotes replace preview estimates once the visitor approves Consent Cards.
 */
export const STUDIO_TRACKS = [
  {
    trackId: "TRK-01",
    title: "Harbor Fog",
    artist: "Sora & The Slipway",
    isrc: "USHTR2600101",
    iswc: "T-319.402.881-4",
    bpm: 88,
    key: "D minor",
    scenarioTag: "MFN Parity · Cleared",
    scenarioTone: "ok",
    defaultPreset: { usageTier: "festival_doc", durationSec: 45, territory: "worldwide", termYears: 3, includeStems: false, aiTrainingAllowed: false },
    previewMaster: {
      trackId: "TRK-01", title: "Harbor Fog", artist: "Sora & The Slipway", isrc: "USHTR2600101",
      labelName: "Harbor Tape Records", masterControlPct: 100, baseMasterFeeUsd: 450, stemsAvailable: true, stemsSurchargeUsd: 75, mfnRequired: true, optionWindowDays: 14, excludedUsageTiers: [], excludedTerritories: [],
      noAiTrainingClause: { id: "HT-CL-AI-01", verbatim: "Master recording USHTR2600101 may not be ingested into generative AI training datasets." },
      mandatoryClauses: [{ id: "HT-CL-MFN", verbatim: "Master fee is subject to Most-Favored-Nation (MFN) parity with 100% of the composition fee." }],
    },
    previewPub: {
      trackId: "TRK-01", title: "Harbor Fog", iswc: "T-319.402.881-4", publisherName: "Cedar & Wire Publishing",
      baseSyncFee100PctUsd: 500, mfnRequired: true, optionWindowDays: 14, excludedUsageTiers: [], excludedTerritories: [],
      splits: [
        { writer: "Maya Lin (SOCAN)", sharePct: 60, representedByPublisher: true, administrator: "Cedar & Wire Publishing" },
        { writer: "Joon Park (ASCAP)", sharePct: 40, representedByPublisher: true, administrator: "Cedar & Wire Publishing" },
      ],
      noAiTrainingClause: { id: "CW-CL-AI-01", verbatim: "Musical composition T-319.402.881-4 excludes generative AI training." },
      mandatoryClauses: [{ id: "CW-CL-MFN", verbatim: "Composition sync fee carries strict MFN parity with master recording." }],
    },
  },
  {
    trackId: "TRK-02",
    title: "Night Ferry",
    artist: "Maren Okafor",
    isrc: "USHTR2600102",
    iswc: "T-319.402.912-9",
    bpm: 96,
    key: "F# minor",
    scenarioTag: "70% Split Gap · E&O Block",
    scenarioTone: "danger",
    defaultPreset: { usageTier: "festival_doc", durationSec: 30, territory: "worldwide", termYears: 3, includeStems: false, aiTrainingAllowed: false },
    previewMaster: {
      trackId: "TRK-02", title: "Night Ferry", artist: "Maren Okafor", isrc: "USHTR2600102",
      labelName: "Harbor Tape Records", masterControlPct: 100, baseMasterFeeUsd: 350, stemsAvailable: true, stemsSurchargeUsd: 60, mfnRequired: true, optionWindowDays: 14, excludedUsageTiers: [], excludedTerritories: [],
      noAiTrainingClause: { id: "HT-CL-AI-02", verbatim: "Master recording USHTR2600102 prohibits ML audio training." },
      mandatoryClauses: [{ id: "HT-CL-MFN", verbatim: "Master fee is subject to MFN parity." }],
    },
    previewPub: {
      trackId: "TRK-02", title: "Night Ferry", iswc: "T-319.402.912-9", publisherName: "Cedar & Wire Publishing",
      baseSyncFee100PctUsd: 380, mfnRequired: true, optionWindowDays: 14, excludedUsageTiers: [], excludedTerritories: [],
      splits: [
        { writer: "Maren Okafor (PRS)", sharePct: 70, representedByPublisher: true, administrator: "Cedar & Wire Publishing" },
        { writer: "D. Alvarez (External Estate)", sharePct: 30, representedByPublisher: false, administrator: "Alvarez Literary & Music Trust (External)" },
      ],
      noAiTrainingClause: { id: "CW-CL-AI-02", verbatim: "Composition T-319.402.912-9 prohibits generative AI model ingestion." },
      mandatoryClauses: [{ id: "CW-CL-SPLIT", verbatim: "Cedar & Wire controls 70% only. Licensee must clear remaining 30% externally." }],
    },
  },
  {
    trackId: "TRK-03",
    title: "Glass Pier",
    artist: "Velvet Meridian",
    isrc: "USHTR2600103",
    iswc: "T-319.403.004-2",
    bpm: 112,
    key: "A minor",
    scenarioTag: "Over Sealed Cap · Private",
    scenarioTone: "warn",
    defaultPreset: { usageTier: "festival_doc", durationSec: 60, territory: "worldwide", termYears: 3, includeStems: false, aiTrainingAllowed: false },
    previewMaster: {
      trackId: "TRK-03", title: "Glass Pier", artist: "Velvet Meridian", isrc: "USHTR2600103",
      labelName: "Harbor Tape Records", masterControlPct: 100, baseMasterFeeUsd: 570, stemsAvailable: true, stemsSurchargeUsd: 90, mfnRequired: true, optionWindowDays: 14, excludedUsageTiers: [], excludedTerritories: [],
      noAiTrainingClause: { id: "HT-CL-AI-03", verbatim: "Master recording USHTR2600103 prohibits generative AI training." },
      mandatoryClauses: [{ id: "HT-CL-MFN", verbatim: "Master fee is subject to MFN parity." }],
    },
    previewPub: {
      trackId: "TRK-03", title: "Glass Pier", iswc: "T-319.403.004-2", publisherName: "Cedar & Wire Publishing",
      baseSyncFee100PctUsd: 570, mfnRequired: true, optionWindowDays: 14, excludedUsageTiers: [], excludedTerritories: [],
      splits: [
        { writer: "Elena Vance (BMI)", sharePct: 50, representedByPublisher: true, administrator: "Cedar & Wire Publishing" },
        { writer: "Tariq Haddad (SOCAN)", sharePct: 50, representedByPublisher: true, administrator: "Cedar & Wire Publishing" },
      ],
      noAiTrainingClause: { id: "CW-CL-AI-03", verbatim: "Composition T-319.403.004-2 prohibits generative AI training." },
      mandatoryClauses: [{ id: "CW-CL-MFN", verbatim: "Composition sync fee carries MFN parity." }],
    },
  },
  {
    trackId: "TRK-04",
    title: "Static Over Kowloon",
    artist: "Tidewater Electric",
    isrc: "USHTR2600104",
    iswc: "T-319.403.118-7",
    bpm: 124,
    key: "C minor",
    scenarioTag: "Clause Conflict · CW-CL-04",
    scenarioTone: "danger",
    defaultPreset: { usageTier: "commercial_ad", durationSec: 30, territory: "worldwide", termYears: 3, includeStems: false, aiTrainingAllowed: false },
    previewMaster: {
      trackId: "TRK-04", title: "Static Over Kowloon", artist: "Tidewater Electric", isrc: "USHTR2600104",
      labelName: "Harbor Tape Records", masterControlPct: 100, baseMasterFeeUsd: 420, stemsAvailable: false, stemsSurchargeUsd: 0, mfnRequired: true, optionWindowDays: 14, excludedUsageTiers: [], excludedTerritories: [],
      noAiTrainingClause: { id: "HT-CL-AI-04", verbatim: "Master recording USHTR2600104 prohibits generative AI training." },
      mandatoryClauses: [{ id: "HT-CL-MFN", verbatim: "Master fee is subject to MFN parity." }],
    },
    previewPub: {
      trackId: "TRK-04", title: "Static Over Kowloon", iswc: "T-319.403.118-7", publisherName: "Cedar & Wire Publishing",
      baseSyncFee100PctUsd: 450, mfnRequired: true, optionWindowDays: 14, excludedUsageTiers: ["commercial_ad"], excludedTerritories: [],
      exclusionClauses: {
        commercial_ad: {
          id: "CW-CL-04",
          verbatim: "Songwriter Charter Clause CW-CL-04: \"Static Over Kowloon\" (ISWC T-319.403.118-7) is restricted to narrative film, documentary, podcast, and game storytelling; paid commercial brand advertising synchronization is strictly prohibited.",
        },
      },
      splits: [
        { writer: "Kelvin Leung (CASH)", sharePct: 55, representedByPublisher: true, administrator: "Cedar & Wire Publishing" },
        { writer: "Nadia Cho (CASH)", sharePct: 45, representedByPublisher: true, administrator: "Cedar & Wire Publishing" },
      ],
      noAiTrainingClause: { id: "CW-CL-AI-04", verbatim: "Composition T-319.403.118-7 prohibits generative AI model training." },
      mandatoryClauses: [{ id: "CW-CL-04", verbatim: "No commercial brand advertising synchronization permitted." }],
    },
  },
];

export class App {
  static TRACKS = STUDIO_TRACKS;

  static trackIds() {
    return STUDIO_TRACKS.map((t) => t.trackId);
  }

  static findTrack(trackId) {
    return STUDIO_TRACKS.find((t) => t.trackId === trackId) || null;
  }

  static today() {
    const now = new Date();
    const iso = now.toISOString().slice(0, 10);
    const label = new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }).format(now);
    return { iso, label };
  }

  static partnerLinksIn(doc) {
    const masterHref = doc?.querySelector?.("#link-harbortape")?.getAttribute?.("href") || PEER_ENDPOINTS.master.origin;
    const pubHref = doc?.querySelector?.("#link-cedarwire")?.getAttribute?.("href") || PEER_ENDPOINTS.publishing.origin;
    return {
      harborTapeUrl: masterHref,
      cedarWireUrl: pubHref,
    };
  }

  constructor() {
    this.version = 1;
    this.packetSequence = 500;
    this.audio = new AudioPreviewer();
    this.signingKeyPair = null;

    // Browser-local private Production Vault (sly_data — never transmitted to peers!)
    this.vault = {
      projectTitle: "Salt & Signal — Documentary Cut",
      scriptNotes: "Confidential festival rough cut — embargoed until Sundance 2027",
      sealedBudgetCapUsd: 1200,
      producerEntity: "Northlight Documentary LLC",
      producerEmail: "clearances@northlight.example",
    };

    // Pre-loaded ready cue (TRK-01 Harbor Fog) so workbench & Stage 1 Turn B pass immediately
    this.request = {
      trackId: "TRK-01",
      usageTier: "festival_doc",
      durationSec: 45,
      territory: "worldwide",
      termYears: 3,
      includeStems: false,
      aiTrainingAllowed: false,
    };

    this.livePeers = {
      master: { fetched: false, origin: PEER_ENDPOINTS.master.origin, quote: null, digests: null, error: null },
      publishing: { fetched: false, origin: PEER_ENDPOINTS.publishing.origin, quote: null, digests: null, error: null },
    };

    this.privateHolds = {
      master_hold_code: null,
      pub_hold_code: null,
    };

    this.consentLog = [];
    this.activeConsent = null;
    this.sealedPacket = null;
    this.tamperedDemo = false;
    this.reconciliation = this.computeCurrentReconciliation();
  }

  init() {
    registerCueClearReceiptElement();
    this.bindUi();
    this.renderAll();
  }

  /**
   * Compute deterministic MFN / Split-Sheet / Sealed-Budget reconciliation using
   * live cross-origin bridge quotes when fetched, or deterministic local preview quotes.
   */
  computeCurrentReconciliation() {
    const track = App.findTrack(this.request.trackId);
    if (!track) {
      return { ok: false, verdict: "ERROR_UNKNOWN_TRACK", reason: `Unknown trackId ${this.request.trackId}` };
    }
    const masterQuote = this.livePeers.master.fetched && this.livePeers.master.quote?.trackId === this.request.trackId
      ? this.livePeers.master.quote
      : computeMasterQuote(track.previewMaster, this.request);
    const syncQuote = this.livePeers.publishing.fetched && this.livePeers.publishing.quote?.trackId === this.request.trackId
      ? this.livePeers.publishing.quote
      : computeSyncQuote(track.previewPub, this.request);

    return reconcileClearance({
      request: this.request,
      masterQuote,
      syncQuote,
      sealedBudgetCapUsd: this.vault.sealedBudgetCapUsd,
      masterDigest: this.livePeers.master.digests?.catalogSha256 || null,
      syncDigest: this.livePeers.publishing.digests?.catalogSha256 || null,
      includeBudgetNumbers: true,
    });
  }

  getSanitizedBrief() {
    const track = App.findTrack(this.request.trackId) || STUDIO_TRACKS[0];
    const brief = buildSanitizedBrief({
      ...this.request,
      isrc: track.isrc,
      iswc: track.iswc,
    });
    const leak = detectVaultLeak(brief.briefText, this.vault);
    return { ...brief, leakCheck: leak };
  }

  /**
   * Grounded state reader for website_get_workbench_state.
   * Keeps raw vault secrets (script notes, email, budget cap dollar amount) sealed out of model prompts;
   * exposes only boolean budget fit and sanitized request metadata!
   */
  getWorkbenchState() {
    const rec = this.computeCurrentReconciliation();
    this.reconciliation = rec;
    const brief = this.getSanitizedBrief();
    const links = App.partnerLinksIn(typeof document !== "undefined" ? document : null);
    return {
      today: App.today(),
      version: this.version,
      stagedCue: { ...this.request },
      sanitizedBrief: brief.briefText,
      sanitizedBriefChars: brief.charCount,
      vaultPrivacyStatus: {
        budgetCapSealedLocally: true,
        scriptNotesSealedLocally: true,
        producerEmailSealedLocally: true,
        outboundLeakDetected: brief.leakCheck.leaked,
      },
      quoteSource: this.livePeers.master.fetched && this.livePeers.publishing.fetched
        ? "live-cross-origin-bridge"
        : "local-deterministic-preview",
      reconciliation: {
        verdict: rec.verdict,
        clearable: rec.clearable,
        headline: rec.headline,
        recommendation: rec.recommendation,
        mfn: rec.mfn,
        splits: {
          masterControlledPct: rec.splits?.masterControlledPct,
          publishingControlledPct: rec.splits?.publishingControlledPct,
          uncoveredPct: rec.splits?.uncoveredPct,
          complete: rec.splits?.complete,
          unrepresentedWriters: rec.splits?.unrepresentedWriters,
        },
        conflicts: rec.conflicts,
        budgetFitLocalCheck: {
          withinSealedBudget: rec.budget?.withinBudget,
          leakedToPeers: false,
        },
      },
      availableTracks: STUDIO_TRACKS.map((t) => ({
        trackId: t.trackId,
        title: t.title,
        artist: t.artist,
        isrc: t.isrc,
        iswc: t.iswc,
        scenarioTag: t.scenarioTag,
      })),
      partnerLinks: links,
      sealedPacketId: this.sealedPacket?.payload?.packetId || null,
      holdsRecorded: {
        masterHoldPresent: Boolean(this.privateHolds.master_hold_code),
        publishingHoldPresent: Boolean(this.privateHolds.pub_hold_code),
      },
    };
  }

  configureCue(args) {
    const track = App.findTrack(args.trackId);
    if (!track) {
      return { ok: false, reason: `Unknown trackId "${args.trackId}".`, field: "trackId" };
    }
    const usageTier = args.usageTier || track.defaultPreset.usageTier;
    const durationSec = Number(args.durationSec || track.defaultPreset.durationSec);
    const territory = args.territory || track.defaultPreset.territory;
    const termYears = Number(args.termYears || track.defaultPreset.termYears);

    if (!USAGE_TIERS[usageTier]) return { ok: false, reason: `Invalid usageTier "${usageTier}".` };
    if (![15, 30, 45, 60].includes(durationSec)) return { ok: false, reason: `Invalid durationSec "${durationSec}".` };
    if (!TERRITORY_MULTIPLIERS[territory]) return { ok: false, reason: `Invalid territory "${territory}".` };
    if (!TERM_MULTIPLIERS[termYears]) return { ok: false, reason: `Invalid termYears "${termYears}".` };

    this.request = {
      trackId: track.trackId,
      usageTier,
      durationSec,
      territory,
      termYears,
      includeStems: Boolean(args.includeStems),
      aiTrainingAllowed: Boolean(args.aiTrainingAllowed),
    };
    this.livePeers.master.fetched = false;
    this.livePeers.master.quote = null;
    this.livePeers.master.error = null;
    this.livePeers.publishing.fetched = false;
    this.livePeers.publishing.quote = null;
    this.livePeers.publishing.error = null;
    this.sealedPacket = null;
    this.tamperedDemo = false;
    this.version += 1;
    this.reconciliation = this.computeCurrentReconciliation();
    this.renderAll();

    return {
      ok: true,
      version: this.version,
      stagedCue: { ...this.request },
      sanitizedBrief: this.getSanitizedBrief().briefText,
      verdict: this.reconciliation.verdict,
      totalEffectiveUsd: this.reconciliation.mfn.totalEffectiveUsd,
      withinSealedBudget: this.reconciliation.budget.withinBudget,
    };
  }

  reconcileWithQuotes(args) {
    const track = App.findTrack(args.trackId || this.request.trackId);
    if (!track) {
      return { ok: false, reason: "Unknown trackId." };
    }
    const req = {
      trackId: track.trackId,
      usageTier: args.usageTier || this.request.usageTier,
      durationSec: Number(args.durationSec || this.request.durationSec),
      territory: args.territory || this.request.territory,
      termYears: Number(args.termYears || this.request.termYears),
      includeStems: Boolean(args.includeStems ?? this.request.includeStems),
      aiTrainingAllowed: Boolean(args.aiTrainingAllowed ?? this.request.aiTrainingAllowed),
    };
    const masterQuote = computeMasterQuote(track.previewMaster, req);
    if (typeof args.masterFeeUsd === "number" && Number.isFinite(args.masterFeeUsd)) {
      masterQuote.feeUsd = args.masterFeeUsd;
      masterQuote.totalMasterQuotedUsd = args.masterFeeUsd + (masterQuote.stemsFeeUsd || 0);
    }
    const syncQuote = computeSyncQuote(track.previewPub, req);
    if (typeof args.pubFee100PctUsd === "number" && Number.isFinite(args.pubFee100PctUsd)) {
      syncQuote.fee100PctUsd = args.pubFee100PctUsd;
    }
    const result = reconcileClearance({
      request: req,
      masterQuote,
      syncQuote,
      sealedBudgetCapUsd: this.vault.sealedBudgetCapUsd,
      masterDigest: this.livePeers.master.digests?.catalogSha256 || null,
      syncDigest: this.livePeers.publishing.digests?.catalogSha256 || null,
      includeBudgetNumbers: false,
    });
    return result;
  }

  /**
   * Read-only pre-flight check called by BOTH sealClearancePacket() and AssistantMount.reviewDetails().
   */
  checkSealPacket(args) {
    const expected = Number(args.expectedVersion);
    if (!Number.isInteger(expected) || expected !== this.version) {
      return {
        ok: false,
        field: "expectedVersion",
        reason: `Workbench version mismatch (received ${args.expectedVersion}, current is ${this.version}). Call get_workbench_state first.`,
      };
    }
    const trackId = args.trackId || this.request.trackId;
    if (trackId !== this.request.trackId) {
      return {
        ok: false,
        field: "trackId",
        reason: `Requested track ${trackId} does not match currently staged cue ${this.request.trackId}.`,
      };
    }
    const note = String(args.certificationNote || "Music Supervisor E&O Clearance Certification").trim();
    if (note.length > 240) {
      return { ok: false, field: "certificationNote", reason: "Certification note must be 240 characters or fewer." };
    }
    const rec = this.computeCurrentReconciliation();
    if (!rec.ok) {
      return { ok: false, field: "trackId", reason: rec.reason };
    }
    return {
      ok: true,
      trackId: rec.trackId,
      title: rec.title,
      isrc: rec.isrc,
      iswc: rec.iswc,
      verdict: rec.verdict,
      totalEffectiveUsd: rec.mfn.totalEffectiveUsd,
      mfnApplied: rec.mfn.applied,
      publishingControlledPct: rec.splits.publishingControlledPct,
      withinSealedBudget: rec.budget.withinBudget,
      certificationNote: note,
      quoteSource: this.livePeers.master.fetched && this.livePeers.publishing.fetched
        ? "Live Cross-Origin Bridge (SHA-256 Pinned)"
        : "Deterministic Studio Preview",
    };
  }

  async sealClearancePacket(args) {
    const check = this.checkSealPacket(args);
    if (!check.ok) {
      return check;
    }
    if (!this.signingKeyPair) {
      this.signingKeyPair = await generateSigningKeyPair();
    }
    const track = App.findTrack(this.request.trackId);
    const masterQuote = this.livePeers.master.fetched && this.livePeers.master.quote?.trackId === this.request.trackId
      ? this.livePeers.master.quote
      : computeMasterQuote(track.previewMaster, this.request);
    const syncQuote = this.livePeers.publishing.fetched && this.livePeers.publishing.quote?.trackId === this.request.trackId
      ? this.livePeers.publishing.quote
      : computeSyncQuote(track.previewPub, this.request);
    const reconciliation = reconcileClearance({
      request: this.request,
      masterQuote,
      syncQuote,
      sealedBudgetCapUsd: this.vault.sealedBudgetCapUsd,
      masterDigest: this.livePeers.master.digests?.catalogSha256 || null,
      syncDigest: this.livePeers.publishing.digests?.catalogSha256 || null,
      includeBudgetNumbers: false, // Never embed secret budget cap in exported E&O packet!
    });

    this.packetSequence += 1;
    const packetId = `CC-EO-${new Date().getUTCFullYear()}-${this.packetSequence}`;
    const payload = {
      packetId,
      issuedAtUtc: new Date().toISOString(),
      certificationNote: check.certificationNote,
      quoteSource: check.quoteSource,
      request: { ...this.request },
      masterQuote,
      syncQuote,
      reconciliation,
      artifactDigests: {
        masterCatalogSha256: this.livePeers.master.digests?.catalogSha256 || "preview-not-fetched",
        syncCatalogSha256: this.livePeers.publishing.digests?.catalogSha256 || "preview-not-fetched",
        masterManifestSha256: this.livePeers.master.digests?.manifestSha256 || null,
        syncManifestSha256: this.livePeers.publishing.digests?.manifestSha256 || null,
      },
      privacyAttestation: {
        sealedBudgetCapOmitted: true,
        unreleasedScriptNotesOmitted: true,
        producerEmailOmitted: true,
      },
      holdsRecorded: {
        masterHoldIssued: Boolean(this.privateHolds.master_hold_code),
        publishingHoldIssued: Boolean(this.privateHolds.pub_hold_code),
      },
    };

    const signed = await signClearancePacket(payload, this.signingKeyPair);
    this.sealedPacket = signed;
    this.tamperedDemo = false;
    this.version += 1;
    this.renderAll();

    return {
      ok: true,
      packetId,
      verdict: reconciliation.verdict,
      totalEffectiveUsd: reconciliation.mfn.totalEffectiveUsd,
      payloadHash: signed.integrity.payloadHash,
      algorithm: signed.integrity.algorithm,
      version: this.version,
      note: "ECDSA P-256 + SHA-256 E&O Clearance Packet sealed in browser. Private budget cap and script notes were omitted.",
    };
  }

  /**
   * Zero-Key Live Cross-Origin Consent Sequence:
   * Prompts explicit inline Consent Cards for Origin B (Master) then Origin C (Publishing).
   */
  startTwoOriginConsentFlow() {
    this.promptPeerConsent("master");
  }

  promptPeerConsent(peerKey) {
    const peer = PEER_ENDPOINTS[peerKey];
    const brief = this.getSanitizedBrief();
    this.activeConsent = {
      peerKey,
      peerLabel: peer.label,
      peerOrigin: peer.origin,
      networkUrl: `${peer.origin}/${peer.networkName}`,
      briefText: brief.briefText,
      charCount: brief.charCount,
      strippedFields: brief.strippedFields,
    };
    this.renderConsentCard();
  }

  async resolveInlineConsent(decision) {
    if (!this.activeConsent) return;
    const current = this.activeConsent;
    this.activeConsent = null;
    this.renderConsentCard();

    if (decision !== "allow") {
      this.consentLog.unshift({
        time: new Date().toLocaleTimeString(),
        origin: current.peerOrigin,
        label: current.peerLabel,
        decision: "DECLINED",
        detail: "Zero bytes sent to peer origin.",
      });
      this.renderAll();
      return;
    }

    this.livePeers[current.peerKey].error = null;
    this.renderPeerStatusText(`Connecting cross-origin Action Bridge to ${current.peerOrigin}…`);
    try {
      const args = current.peerKey === "master"
        ? {
            trackId: this.request.trackId,
            usageTier: this.request.usageTier,
            durationSec: this.request.durationSec,
            territory: this.request.territory,
            termYears: this.request.termYears,
            includeStems: this.request.includeStems,
            aiTrainingAllowed: this.request.aiTrainingAllowed,
          }
        : {
            trackId: this.request.trackId,
            usageTier: this.request.usageTier,
            durationSec: this.request.durationSec,
            territory: this.request.territory,
            termYears: this.request.termYears,
            aiTrainingAllowed: this.request.aiTrainingAllowed,
          };

      const res = await fetchLivePeerQuote(current.peerKey, args);
      this.livePeers[current.peerKey] = {
        fetched: true,
        origin: res.origin,
        quote: res.quote,
        digests: res.digests,
        error: null,
      };
      this.consentLog.unshift({
        time: new Date().toLocaleTimeString(),
        origin: current.peerOrigin,
        label: current.peerLabel,
        decision: "ALLOWED",
        detail: `Bridge OK · catalog SHA-256 ${res.digests.catalogSha256.slice(0, 12)}…`,
      });
      this.reconciliation = this.computeCurrentReconciliation();
      this.renderAll();

      // Proceed to Origin C consent card after Origin B completes
      if (current.peerKey === "master" && !this.livePeers.publishing.fetched) {
        this.promptPeerConsent("publishing");
      }
    } catch (error) {
      this.livePeers[current.peerKey].error = error.message;
      this.consentLog.unshift({
        time: new Date().toLocaleTimeString(),
        origin: current.peerOrigin,
        label: current.peerLabel,
        decision: "ERROR",
        detail: error.message,
      });
      this.renderAll();
    }
  }

  async triggerCrossOriginHold(peerKey) {
    const peer = PEER_ENDPOINTS[peerKey];
    const args = peerKey === "master"
      ? {
          trackId: this.request.trackId,
          usageTier: this.request.usageTier,
          durationSec: this.request.durationSec,
          territory: this.request.territory,
          termYears: this.request.termYears,
          includeStems: this.request.includeStems,
          aiTrainingAllowed: this.request.aiTrainingAllowed,
        }
      : {
          trackId: this.request.trackId,
          usageTier: this.request.usageTier,
          durationSec: this.request.durationSec,
          territory: this.request.territory,
          termYears: this.request.termYears,
          aiTrainingAllowed: this.request.aiTrainingAllowed,
        };
    this.renderPeerStatusText(`Opening origin-isolated confirmation window on ${peer.origin}…`);
    try {
      const res = await executeLivePeerHold(peerKey, args);
      if (!res?.ok) {
        this.consentLog.unshift({
          time: new Date().toLocaleTimeString(),
          origin: peer.origin,
          label: peer.label,
          decision: "HOLD CANCELLED",
          detail: res?.reason || "Visitor cancelled in partner window.",
        });
      } else {
        const keyName = peerKey === "master" ? "master_hold_code" : "pub_hold_code";
        const code = res.sly_data?.[keyName] || null;
        this.privateHolds[keyName] = code;
        this.consentLog.unshift({
          time: new Date().toLocaleTimeString(),
          origin: peer.origin,
          label: peer.label,
          decision: "HOLD ISSUED",
          detail: `Opaque sly_data ${keyName}: ${code || "recorded"} (email stayed on partner origin).`,
        });
      }
      this.renderAll();
    } catch (error) {
      this.consentLog.unshift({
        time: new Date().toLocaleTimeString(),
        origin: peer.origin,
        label: peer.label,
        decision: "HOLD ERROR",
        detail: error.message,
      });
      this.renderAll();
    }
  }

  renderPeerStatusText(text) {
    const el = typeof document !== "undefined" ? document.querySelector("#bridge-status-line") : null;
    if (el) el.textContent = text;
  }

  bindUi() {
    if (typeof document === "undefined") return;

    const bindVault = (sel, field, isNum = false) => {
      const el = document.querySelector(sel);
      el?.addEventListener("input", () => {
        this.vault[field] = isNum ? Math.max(100, Number(el.value) || 0) : el.value;
        this.reconciliation = this.computeCurrentReconciliation();
        this.renderAll();
      });
    };
    bindVault("#vault-project", "projectTitle");
    bindVault("#vault-notes", "scriptNotes");
    bindVault("#vault-budget", "sealedBudgetCapUsd", true);
    bindVault("#vault-budget-range", "sealedBudgetCapUsd", true);

    const syncCue = () => {
      this.configureCue({
        trackId: this.request.trackId,
        usageTier: document.querySelector("#cue-tier")?.value || "festival_doc",
        durationSec: Number(document.querySelector("#cue-duration")?.value || 45),
        territory: document.querySelector("#cue-territory")?.value || "worldwide",
        termYears: Number(document.querySelector("#cue-term")?.value || 3),
        includeStems: Boolean(document.querySelector("#cue-stems")?.checked),
        aiTrainingAllowed: Boolean(document.querySelector("#cue-ai")?.checked),
      });
    };
    for (const sel of ["#cue-tier", "#cue-duration", "#cue-territory", "#cue-term", "#cue-stems", "#cue-ai"]) {
      document.querySelector(sel)?.addEventListener("change", syncCue);
    }

    document.querySelector("#btn-play-preview")?.addEventListener("click", () => {
      this.audio.toggle(this.request.trackId, (activeId, step) => {
        this.renderWaveform(activeId, step);
      });
      this.renderWaveform(this.audio.playingTrackId, this.audio.step);
    });

    document.querySelector("#btn-run-two-origin")?.addEventListener("click", () => {
      this.startTwoOriginConsentFlow();
    });
    document.querySelector("#hero-demo-btn")?.addEventListener("click", () => {
      document.querySelector("#workbench")?.scrollIntoView?.({ behavior: "smooth" });
      this.startTwoOriginConsentFlow();
    });

    document.querySelector("#btn-consent-allow")?.addEventListener("click", () => {
      void this.resolveInlineConsent("allow");
    });
    document.querySelector("#btn-consent-decline")?.addEventListener("click", () => {
      void this.resolveInlineConsent("decline");
    });

    document.querySelector("#btn-hold-master")?.addEventListener("click", () => {
      void this.triggerCrossOriginHold("master");
    });
    document.querySelector("#btn-hold-pub")?.addEventListener("click", () => {
      void this.triggerCrossOriginHold("publishing");
    });

    document.querySelector("#btn-seal-packet")?.addEventListener("click", async () => {
      await this.sealClearancePacket({
        expectedVersion: this.version,
        trackId: this.request.trackId,
        certificationNote: "Music Supervisor E&O Clearance Certification",
      });
    });

    document.querySelector("#btn-tamper-toggle")?.addEventListener("click", () => {
      if (!this.sealedPacket) return;
      this.tamperedDemo = !this.tamperedDemo;
      void this.renderSealedPacket();
    });

    document.querySelector("#btn-download-packet")?.addEventListener("click", () => {
      if (!this.sealedPacket) return;
      const blob = new Blob([JSON.stringify(this.sealedPacket, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${this.sealedPacket.payload.packetId}.eo-clearance.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  renderConsentCard() {
    if (typeof document === "undefined") return;
    const card = document.querySelector("#inline-consent-card");
    if (!card) return;
    if (!this.activeConsent) {
      card.hidden = true;
      return;
    }
    card.hidden = false;
    const set = (sel, val) => {
      const el = document.querySelector(sel);
      if (el) el.textContent = val;
    };
    set("#consent-peer-label", this.activeConsent.peerLabel);
    set("#consent-peer-origin", this.activeConsent.networkUrl);
    set("#consent-brief-preview", this.activeConsent.briefText);
    set("#consent-char-count", `${this.activeConsent.charCount} / 140 chars · 0 vault secrets`);
  }

  renderWaveform(activeId = null, step = 0) {
    if (typeof document === "undefined") return;
    const btn = document.querySelector("#btn-play-preview");
    if (btn) {
      btn.textContent = activeId === this.request.trackId ? "■ Stop Motif Preview" : "▶ Audition Synth Motif";
    }
    const barsWrap = document.querySelector("#waveform-bars");
    if (!barsWrap || typeof barsWrap.replaceChildren !== "function") return;
    const bars = this.audio.getBars(this.request.trackId);
    const activeCount = Math.round((this.request.durationSec / 60) * bars.length);
    const nodes = bars.map((height, idx) => {
      const bar = document.createElement("span");
      bar.className = "wf-bar";
      if (idx < activeCount) bar.classList.add("in-slice");
      if (activeId === this.request.trackId && idx === step % bars.length) bar.classList.add("playhead");
      bar.style.height = `${height}%`;
      return bar;
    });
    barsWrap.replaceChildren(...nodes);
  }

  async renderSealedPacket() {
    if (typeof document === "undefined") return;
    const box = document.querySelector("#sealed-packet-area");
    if (!box) return;
    if (!this.sealedPacket) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    const shown = structuredClone(this.sealedPacket);
    if (this.tamperedDemo) {
      shown.payload.reconciliation.mfn.totalEffectiveUsd -= 1; // 1-byte tamper demo!
    }
    const verifier = await verifyClearancePacket(shown);
    const receiptEl = document.querySelector("#receipt-component");
    if (receiptEl) {
      receiptEl.packet = shown;
    }
    const tamperBtn = document.querySelector("#btn-tamper-toggle");
    if (tamperBtn) {
      const labelSpan = tamperBtn.querySelector("span");
      const text = this.tamperedDemo
        ? "Restore Authentic Packet Bytes"
        : "Simulate 1-Byte Fee Tamper ($-1)";
      if (labelSpan) labelSpan.textContent = text;
      else tamperBtn.textContent = text;
    }
    const summaryEl = document.querySelector("#packet-verify-summary");
    if (summaryEl) {
      summaryEl.textContent = verifier.valid
        ? `AUTHENTIC · ${shown.payload.packetId} · SHA-256 ${shown.integrity.payloadHash.slice(0, 20)}… · Private cap omitted`
        : `${verifier.reason}`;
      summaryEl.dataset.state = verifier.valid ? "valid" : "tampered";
    }
  }

  renderAll() {
    if (typeof document === "undefined") return;
    const rec = this.computeCurrentReconciliation();
    this.reconciliation = rec;

    // 1. Track selector cards
    const trackList = document.querySelector("#track-selector-list");
    if (trackList && typeof trackList.replaceChildren === "function") {
      const cards = STUDIO_TRACKS.map((t) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `track-card${t.trackId === this.request.trackId ? " active" : ""}`;
        btn.addEventListener("click", () => {
          this.audio.stop();
          this.configureCue({ trackId: t.trackId, ...t.defaultPreset });
        });
        const top = document.createElement("div");
        top.className = "track-card-top";
        const idSpan = document.createElement("span");
        idSpan.className = "track-id";
        idSpan.textContent = `${t.trackId} · ${t.bpm} BPM · ${t.key}`;
        const tag = document.createElement("span");
        tag.className = `scenario-pill ${t.scenarioTone}`;
        tag.textContent = t.scenarioTag;
        top.append(idSpan, tag);

        const title = document.createElement("strong");
        title.className = "track-title";
        title.textContent = t.title;
        const sub = document.createElement("span");
        sub.className = "track-artist";
        sub.textContent = `${t.artist} · ${t.isrc} / ${t.iswc}`;
        btn.append(top, title, sub);
        return btn;
      });
      trackList.replaceChildren(...cards);
    }

    // 2. Sync form controls
    const setVal = (sel, v) => {
      const el = document.querySelector(sel);
      if (el && el.value !== String(v)) el.value = String(v);
    };
    setVal("#vault-project", this.vault.projectTitle);
    setVal("#vault-notes", this.vault.scriptNotes);
    setVal("#vault-budget", this.vault.sealedBudgetCapUsd);
    setVal("#vault-budget-range", this.vault.sealedBudgetCapUsd);
    setVal("#cue-tier", this.request.usageTier);
    setVal("#cue-duration", this.request.durationSec);
    setVal("#cue-territory", this.request.territory);
    setVal("#cue-term", this.request.termYears);
    const stemsEl = document.querySelector("#cue-stems");
    if (stemsEl) stemsEl.checked = Boolean(this.request.includeStems);
    const aiEl = document.querySelector("#cue-ai");
    if (aiEl) aiEl.checked = Boolean(this.request.aiTrainingAllowed);

    // 3. Waveform & brief X-ray
    this.renderWaveform(this.audio.playingTrackId, this.audio.step);
    const brief = this.getSanitizedBrief();
    const setText = (sel, txt) => {
      const el = document.querySelector(sel);
      if (el) el.textContent = txt;
    };
    setText("#xray-brief-text", brief.briefText);
    setText("#xray-char-badge", `${brief.charCount} / 140 chars · ${brief.leakCheck.leaked ? "LEAK BLOCKED" : "0 VAULT LEAKS"}`);
    setText("#vault-cap-badge", `$${this.vault.sealedBudgetCapUsd.toLocaleString()} USD SEALED`);

    // 4. Live bridge status
    const bothLive = this.livePeers.master.fetched && this.livePeers.publishing.fetched;
    setText(
      "#bridge-status-line",
      bothLive
        ? `LIVE 2-ORIGIN BRIDGE VERIFIED · Master SHA-256 ${this.livePeers.master.digests.catalogSha256.slice(0, 10)}… · Pub SHA-256 ${this.livePeers.publishing.digests.catalogSha256.slice(0, 10)}…`
        : "Deterministic Studio Preview active — click Request Live Two-Origin Quotes to run live CORS & Action Bridge quotes after Consent Cards.",
    );

    // 5. Reconciliation Matrix
    if (rec.ok) {
      const banner = document.querySelector("#verdict-banner");
      if (banner) {
        banner.dataset.verdict = rec.verdict;
      }
      setText("#verdict-code", rec.verdict.replaceAll("_", " "));
      setText("#verdict-headline", rec.headline);
      setText("#verdict-recommendation", rec.recommendation);

      setText("#res-master-base", `$${rec.mfn.baseMasterFeeUsd}`);
      setText("#res-master-eff", `$${rec.mfn.effectiveMasterFeeUsd}${rec.mfn.masterAdjustmentUsd > 0 ? ` (+$${rec.mfn.masterAdjustmentUsd} MFN)` : ""}`);
      setText("#res-master-origin", this.livePeers.master.fetched ? `LIVE · ${PEER_ENDPOINTS.master.origin}` : `PREVIEW · ${PEER_ENDPOINTS.master.origin}`);

      setText("#res-pub-base", `$${rec.mfn.baseSync100FeeUsd}`);
      setText("#res-pub-eff", `$${rec.mfn.effectiveSync100FeeUsd}${rec.mfn.syncAdjustmentUsd > 0 ? ` (+$${rec.mfn.syncAdjustmentUsd} MFN)` : ""}`);
      setText("#res-pub-origin", this.livePeers.publishing.fetched ? `LIVE · ${PEER_ENDPOINTS.publishing.origin}` : `PREVIEW · ${PEER_ENDPOINTS.publishing.origin}`);
      setText("#res-pub-splits", `${rec.splits.publishingControlledPct}% Controlled${rec.splits.uncoveredPct ? ` · ${rec.splits.uncoveredPct}% UNCLEARED` : " · Complete"}`);

      // Visual Split Bar
      const splitBar = document.querySelector("#reconcile-split-bar");
      if (splitBar && typeof splitBar.replaceChildren === "function") {
        const segs = rec.splits.writers.map((w) => {
          const s = document.createElement("div");
          s.className = w.representedByPublisher ? "seg owned" : "seg external";
          s.style.width = `${w.sharePct}%`;
          s.title = `${w.writer} (${w.sharePct}%)`;
          return s;
        });
        splitBar.replaceChildren(...segs);
      }

      setText("#res-total-effective", `$${rec.mfn.totalEffectiveUsd.toLocaleString()}`);
      setText(
        "#res-budget-local",
        rec.budget.withinBudget
          ? `Within sealed $${rec.budget.sealedBudgetCapUsd.toLocaleString()} cap ($${rec.budget.headroomOrOverrunUsd} headroom · private)`
          : `Exceeds sealed $${rec.budget.sealedBudgetCapUsd.toLocaleString()} cap by $${Math.abs(rec.budget.headroomOrOverrunUsd)} (cap never leaked)`,
      );

      const conflictBox = document.querySelector("#res-conflicts-box");
      if (conflictBox) {
        if (rec.conflicts.length) {
          conflictBox.hidden = false;
          conflictBox.textContent = rec.conflicts.map((c) => `[${c.clauseId}] ${c.verbatim}`).join(" ");
        } else if (!rec.splits.complete) {
          conflictBox.hidden = false;
          conflictBox.textContent = `E&O SPLIT GAP: ${rec.splits.unrepresentedWriters.map((w) => `${w.writer} ${w.sharePct}% (${w.administrator})`).join(", ")}`;
        } else {
          conflictBox.hidden = true;
        }
      }
    }

    // 6. Private Hold Codes (sly_data)
    const holdsBox = document.querySelector("#private-holds-box");
    if (holdsBox) {
      const lines = [];
      if (this.privateHolds.master_hold_code) lines.push(`℗ Master Hold (sly_data): ${this.privateHolds.master_hold_code}`);
      if (this.privateHolds.pub_hold_code) lines.push(`© Publishing Hold (sly_data): ${this.privateHolds.pub_hold_code}`);
      holdsBox.hidden = lines.length === 0;
      holdsBox.textContent = lines.join("  |  ");
    }

    // 7. Consent & Bridge Audit Log
    const logList = document.querySelector("#consent-audit-log");
    if (logList && typeof logList.replaceChildren === "function") {
      if (!this.consentLog.length) {
        const li = document.createElement("li");
        li.textContent = "Zero peer contacts yet. Partners are never fetched until you click Allow on a Consent Card.";
        logList.replaceChildren(li);
      } else {
        const items = this.consentLog.slice(0, 6).map((e) => {
          const li = document.createElement("li");
          li.textContent = `[${e.time}] ${e.decision} · ${e.origin} — ${e.detail}`;
          return li;
        });
        logList.replaceChildren(...items);
      }
    }

    this.renderConsentCard();
    void this.renderSealedPacket();
  }
}

App.page = new App();
if (typeof window !== "undefined") {
  App.page.init();
}
