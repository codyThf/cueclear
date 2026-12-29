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

const BASE = "http://[::1]:8083";
const CALL_BUDGET = 16000;

test("Cedar & Wire Publishing: manifest and 2-agent network pass validation within CALL_BUDGET", async () => {
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  const config = JSON.parse(await readFile(new URL("../cedar_wire_publishing.network.json", import.meta.url), "utf8"));
  const network = new AgentNetwork(config, "cedar_wire_publishing");
  assert.deepEqual(validateNetwork(network).errors, []);
  assert.equal(network.findFrontMan(), "cedar_wire_desk");
  assert.ok(config.tools.some((t) => t.name === "sync_option_clerk"));

  const registry = new ActionRegistry();
  const scope = { base: BASE, network: "cedar_wire_publishing" };
  registerActions({ register: (def) => registry.register(scope, def) });

  const frontSpec = network.getAgentSpec("cedar_wire_desk");
  const { toolSchemas } = await buildToolTable({
    network,
    manifest,
    actions: registry,
    baseOrigin: BASE,
    isTop: true,
    confirmWebsiteActions: async () => false,
  }, frontSpec, new Set(), null);
  const chars = frontSpec.instructions.length + JSON.stringify(toolSchemas).length;
  assert.ok(chars < CALL_BUDGET, `Prompt+tools ${chars} exceeded ${CALL_BUDGET}`);
});

test("Cedar & Wire Publishing: refuses incomplete split TRK-02 and commercial TRK-04, approves clean TRK-01 with sly_data", () => {
  const q2 = App.page.quoteSync({ trackId: "TRK-02", usageTier: "festival_doc", durationSec: 30, territory: "worldwide", termYears: 3 });
  assert.equal(q2.controlledPct, 70);
  assert.equal(q2.splitsComplete, false);

  const q4 = App.page.quoteSync({ trackId: "TRK-04", usageTier: "commercial_ad", durationSec: 30, territory: "worldwide", termYears: 3 });
  assert.equal(q4.excluded, true);
  assert.equal(q4.exclusions[0].clauseId, "CW-CL-04");

  const state = App.page.getState();
  const details = AssistantMount.reviewDetails("reserve_local_sync_option", {
    expectedVersion: state.version,
    productionEntity: "Northlight Pictures",
    contactEmail: "clearances@northlight.example",
  });
  assert.equal(details.refusal, undefined);
  assert.match(details.Composition, /Harbor Fog/);

  const res = App.page.reserveLocalOption({
    expectedVersion: state.version,
    productionEntity: "Northlight Pictures",
    contactEmail: "clearances@northlight.example",
  });
  assert.equal(res.ok, true);
  assert.match(res.sly_data.pub_hold_code, /^CW-SYNC-\d+$/);

  // Switch to TRK-02 (70% split) and verify hold is refused
  const prep = App.page.prepareOption({ trackId: "TRK-02", usageTier: "festival_doc", durationSec: 30, territory: "worldwide", termYears: 3 });
  const refused = App.page.reserveLocalOption({
    expectedVersion: prep.version,
    productionEntity: "Northlight Pictures",
    contactEmail: "clearances@northlight.example",
  });
  assert.equal(refused.ok, false);
  assert.match(refused.reason, /70%/);
});

test("Cedar & Wire Publishing: bridge shares public reads ('*') and restricts hold_sync_option to Hub origin", () => {
  const registry = new ActionRegistry();
  const scope = { base: BASE, network: "cedar_wire_publishing" };
  registerBridgeActions({ register: (def) => registry.register(scope, def) });
  const byName = new Map([...registry.entries.values()].map((e) => [e.name, e]));
  assert.deepEqual(byName.get("get_composition_catalog").callerOrigins, ["*"]);
  assert.deepEqual(byName.get("quote_sync_license").callerOrigins, ["*"]);
  assert.equal(byName.get("hold_sync_option").confirmsInWindow, true);
  assert.equal(byName.get("hold_sync_option").effect, "irreversible");
  assert.ok(!byName.get("hold_sync_option").callerOrigins.includes("*"));
});
