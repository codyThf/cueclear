import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { buildToolTable } from "../runtime/runner.js";
import { App } from "../js/app.js";
import { registerActions } from "../site-actions.js";
import { registerActions as registerBridgeActions } from "../bridge/bridge-actions.js";
import { AssistantMount } from "../site.js";

const BASE = "http://127.0.0.1:8080";
const CALL_BUDGET = 16000;

test("CueClear Desk: manifest and compiled 2-agent network pass runtime validation within CALL_BUDGET", async () => {
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  const config = JSON.parse(await readFile(new URL("../cueclear_desk.network.json", import.meta.url), "utf8"));
  const network = new AgentNetwork(config, "cueclear_desk");
  const validation = validateNetwork(network);
  assert.deepEqual(validation.errors, []);
  assert.equal(network.findFrontMan(), "cueclear_supervisor");
  assert.ok(config.tools.some((t) => t.name === "clearance_packet_officer"));

  const registry = new ActionRegistry();
  const scope = { base: BASE, network: "cueclear_desk" };
  registerActions({ register: (def) => registry.register(scope, def) });

  const frontSpec = network.getAgentSpec("cueclear_supervisor");
  const { toolSchemas } = await buildToolTable({
    network,
    manifest,
    actions: registry,
    baseOrigin: BASE,
    isTop: true,
    confirmWebsiteActions: async () => false,
  }, frontSpec, new Set(), null);
  const promptChars = frontSpec.instructions.length + JSON.stringify(toolSchemas).length;
  assert.ok(promptChars < CALL_BUDGET, `Prompt+tools ${promptChars} exceeded ${CALL_BUDGET}`);
});

test("CueClear Desk: get_workbench_state never exposes sealed budget amount, script notes, or email", () => {
  const state = App.page.getWorkbenchState();
  const serialized = JSON.stringify(state);
  assert.equal(state.stagedCue.trackId, "TRK-01");
  assert.equal(state.vaultPrivacyStatus.outboundLeakDetected, false);
  assert.ok(!serialized.includes("Sundance 2027"), "Embargoed script notes leaked into workbench state");
  assert.ok(!serialized.includes("clearances@northlight.example"), "Producer email leaked into workbench state");
  assert.ok(!serialized.includes("1200"), "Sealed budget dollar cap leaked into model-visible state");
});

test("CueClear Desk: seal_clearance_packet requires exact expectedVersion and shows details in dialog", async () => {
  const state = App.page.getWorkbenchState();
  const stale = App.page.checkSealPacket({ expectedVersion: state.version + 99, trackId: "TRK-01" });
  assert.equal(stale.ok, false);

  const dialog = AssistantMount.reviewDetails("seal_clearance_packet", {
    expectedVersion: state.version,
    trackId: "TRK-01",
    certificationNote: "Unit test check",
  });
  assert.equal(dialog.refusal, undefined);
  assert.match(dialog.Track, /Harbor Fog/);
  assert.equal(dialog["Certification Note"], "Unit test check");

  const sealed = await App.page.sealClearancePacket({
    expectedVersion: state.version,
    trackId: "TRK-01",
    certificationNote: "Unit test check",
  });
  assert.equal(sealed.ok, true);
  assert.equal(sealed.algorithm, "ECDSA-P256-SHA256");
  assert.equal(sealed.payloadHash.length, 64);
});

test("CueClear Desk: bridge shares public read-only get_workbench_state with '*' and zero private data", () => {
  const registry = new ActionRegistry();
  const scope = { base: BASE, network: "cueclear_desk" };
  registerBridgeActions({ register: (def) => registry.register(scope, def) });
  const entries = [...registry.entries.values()];
  assert.equal(entries.length, 1);
  assert.equal(entries[0].name, "get_workbench_state");
  assert.equal(entries[0].effect, "read");
  assert.deepEqual(entries[0].callerOrigins, ["*"]);
});
