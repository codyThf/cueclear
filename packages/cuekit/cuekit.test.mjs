import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  buildSanitizedBrief,
  computeMasterQuote,
  computeSyncQuote,
  detectVaultLeak,
  reconcileClearance,
  signClearancePacket,
} from "./clearance-engine.js";
import { verifyClearancePacket } from "./clearance-verifier.js";
import { generateRightsDesk } from "./cuekit-build.mjs";
import { HARBOR_TAPE_CATALOG, findMasterTrack } from "../../sites/harbortape-records/js/catalog-data.js";
import { CEDAR_WIRE_CATALOG, findCompositionWork } from "../../sites/cedarwire-pub/js/catalog-data.js";

test("TRK-01 Harbor Fog: MFN parity bumps master $450 -> $500 and clears within $1200 sealed cap", () => {
  const req = { trackId: "TRK-01", usageTier: "festival_doc", durationSec: 45, territory: "worldwide", termYears: 3, includeStems: false, aiTrainingAllowed: false };
  const m = computeMasterQuote(findMasterTrack("TRK-01"), req);
  const s = computeSyncQuote(findCompositionWork("TRK-01"), req);
  assert.equal(m.feeUsd, 450);
  assert.equal(s.fee100PctUsd, 500);
  assert.equal(s.splitsComplete, true);

  const rec = reconcileClearance({ request: req, masterQuote: m, syncQuote: s, sealedBudgetCapUsd: 1200 });
  assert.equal(rec.verdict, "CLEARED_FOR_HOLD");
  assert.equal(rec.mfn.applied, true);
  assert.equal(rec.mfn.effectiveMasterFeeUsd, 500);
  assert.equal(rec.mfn.effectiveSync100FeeUsd, 500);
  assert.equal(rec.mfn.masterAdjustmentUsd, 50);
  assert.equal(rec.mfn.totalEffectiveUsd, 1000);
  assert.equal(rec.budget.withinBudget, true);
  assert.equal(rec.budget.headroomOrOverrunUsd, 200);
});

test("TRK-02 Night Ferry: blocks E&O clearance on 70%/100% split gap", () => {
  const req = { trackId: "TRK-02", usageTier: "festival_doc", durationSec: 30, territory: "worldwide", termYears: 3 };
  const m = computeMasterQuote(findMasterTrack("TRK-02"), req);
  const s = computeSyncQuote(findCompositionWork("TRK-02"), req);
  assert.equal(s.controlledPct, 70);
  assert.equal(s.uncoveredPct, 30);
  assert.equal(s.splitsComplete, false);

  const rec = reconcileClearance({ request: req, masterQuote: m, syncQuote: s, sealedBudgetCapUsd: 1200 });
  assert.equal(rec.verdict, "BLOCKED_INCOMPLETE_SPLIT");
  assert.equal(rec.clearable, false);
  assert.equal(rec.splits.unrepresentedWriters.length, 1);
});

test("TRK-03 Glass Pier: detects overrun against private $1200 cap at 60s and fits at 30s", () => {
  const req60 = { trackId: "TRK-03", usageTier: "festival_doc", durationSec: 60, territory: "worldwide", termYears: 3 };
  const rec60 = reconcileClearance({
    request: req60,
    masterQuote: computeMasterQuote(findMasterTrack("TRK-03"), req60),
    syncQuote: computeSyncQuote(findCompositionWork("TRK-03"), req60),
    sealedBudgetCapUsd: 1200,
  });
  assert.equal(rec60.mfn.totalEffectiveUsd, 1600);
  assert.equal(rec60.verdict, "OVER_SEALED_BUDGET");
  assert.equal(rec60.budget.withinBudget, false);
  assert.equal(rec60.budget.leakedToPeers, false);

  const req30 = { ...req60, durationSec: 30 };
  const rec30 = reconcileClearance({
    request: req30,
    masterQuote: computeMasterQuote(findMasterTrack("TRK-03"), req30),
    syncQuote: computeSyncQuote(findCompositionWork("TRK-03"), req30),
    sealedBudgetCapUsd: 1200,
  });
  assert.equal(rec30.mfn.totalEffectiveUsd, 1030);
  assert.equal(rec30.verdict, "CLEARED_FOR_HOLD");
});

test("TRK-04 Static Over Kowloon: catches verbatim CW-CL-04 commercial exclusion conflict & no-AI clause", () => {
  const req = { trackId: "TRK-04", usageTier: "commercial_ad", durationSec: 30, territory: "worldwide", termYears: 3 };
  const rec = reconcileClearance({
    request: req,
    masterQuote: computeMasterQuote(findMasterTrack("TRK-04"), req),
    syncQuote: computeSyncQuote(findCompositionWork("TRK-04"), req),
    sealedBudgetCapUsd: 5000,
  });
  assert.equal(rec.verdict, "BLOCKED_CLAUSE_CONFLICT");
  assert.equal(rec.conflicts[0].clauseId, "CW-CL-04");

  const aiReq = { trackId: "TRK-01", usageTier: "festival_doc", durationSec: 30, territory: "worldwide", termYears: 3, aiTrainingAllowed: true };
  const aiRec = reconcileClearance({
    request: aiReq,
    masterQuote: computeMasterQuote(findMasterTrack("TRK-01"), aiReq),
    syncQuote: computeSyncQuote(findCompositionWork("TRK-01"), aiReq),
    sealedBudgetCapUsd: 5000,
  });
  assert.equal(aiRec.verdict, "BLOCKED_CLAUSE_CONFLICT");
  assert.equal(aiRec.conflicts.length, 2);
});

test("Sanitized brief stays under 140 chars and detectVaultLeak catches leaked budget or title", () => {
  const vault = {
    projectTitle: "Salt & Signal",
    scriptNotes: "Sundance embargo",
    sealedBudgetCapUsd: 1200,
    producerEmail: "clearances@northlight.example",
  };
  const brief = buildSanitizedBrief({
    trackId: "TRK-01",
    isrc: HARBOR_TAPE_CATALOG.works[0].isrc,
    usageTier: "festival_doc",
    durationSec: 45,
    territory: "worldwide",
    termYears: 3,
  });
  assert.ok(brief.withinConsentLimit && brief.charCount <= 140);
  assert.equal(detectVaultLeak(brief.briefText, vault).leaked, false);

  const badLeak = detectVaultLeak("Quote TRK-01 for Salt & Signal under $1200 max", vault);
  assert.equal(badLeak.leaked, true);
  assert.ok(badLeak.leaks.includes("projectTitle"));
  assert.ok(badLeak.leaks.includes("sealedBudgetCapUsd"));
});

test("ECDSA P-256 + SHA-256 packet verifies cleanly and rejects 1-byte fee tamper", async () => {
  const req = { trackId: "TRK-01", usageTier: "festival_doc", durationSec: 45, territory: "worldwide", termYears: 3 };
  const masterQuote = computeMasterQuote(findMasterTrack("TRK-01"), req);
  const syncQuote = computeSyncQuote(findCompositionWork("TRK-01"), req);
  const reconciliation = reconcileClearance({
    request: req,
    masterQuote,
    syncQuote,
    sealedBudgetCapUsd: 1200,
    includeBudgetNumbers: false,
  });
  const packet = await signClearancePacket({
    packetId: "CC-EO-2026-TEST",
    request: req,
    masterQuote,
    syncQuote,
    reconciliation,
  });
  const verified = await verifyClearancePacket(packet);
  assert.equal(verified.valid, true);

  // Flip 1 byte in totalEffectiveUsd ($1000 -> $999)
  const tampered = structuredClone(packet);
  tampered.payload.reconciliation.mfn.totalEffectiveUsd = 999;
  const tamperedResult = await verifyClearancePacket(tampered);
  assert.equal(tamperedResult.valid, false);
  assert.equal(tamperedResult.checks.find((c) => c.id === "sha256_payload").ok, false);
  assert.equal(tamperedResult.checks.find((c) => c.id === "ecdsa_p256").ok, false);
});

test("CueKit CLI generates complete WWAW MVP 0.3 static Rights Desk bundle", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "cuekit-test-"));
  try {
    const res = await generateRightsDesk(new URL("./example-catalog.json", import.meta.url).pathname, tmp);
    assert.equal(res.slug, "north_pier_label");
    assert.equal(res.catalogDigest.length, 64);
    const manifest = JSON.parse(await readFile(path.join(tmp, "agent-manifest.json"), "utf8"));
    assert.equal(manifest.networks[0].name, "north_pier_label");
    assert.equal(manifest.cuekit.catalogSha256, res.catalogDigest);
    const headers = await readFile(path.join(tmp, "_headers"), "utf8");
    assert.match(headers, /Access-Control-Allow-Origin: \*/);
    assert.match(headers, /sandbox-worker\.js/);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test("Catalog JSON files match JS catalog exports identically", async () => {
  const htJson = JSON.parse(await readFile(new URL("../../sites/harbortape-records/catalog.json", import.meta.url), "utf8"));
  const cwJson = JSON.parse(await readFile(new URL("../../sites/cedarwire-pub/catalog.json", import.meta.url), "utf8"));
  assert.deepEqual(htJson, HARBOR_TAPE_CATALOG);
  assert.deepEqual(cwJson, CEDAR_WIRE_CATALOG);
});
