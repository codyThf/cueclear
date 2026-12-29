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

const BASE = "http://localhost:8081";
const CALL_BUDGET = 16000;

test("Harbor Tape Records: manifest and 2-agent network pass validation within CALL_BUDGET", async () => {
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  const config = JSON.parse(await readFile(new URL("../harbor_tape_master.network.json", import.meta.url), "utf8"));
  const network = new AgentNetwork(config, "harbor_tape_master");
  assert.deepEqual(validateNetwork(network).errors, []);
  assert.equal(network.findFrontMan(), "harbor_tape_desk");
  assert.ok(config.tools.some((t) => t.name === "master_option_clerk"));

  const registry = new ActionRegistry();
  const scope = { base: BASE, network: "harbor_tape_master" };
  registerActions({ register: (def) => registry.register(scope, def) });

  const frontSpec = network.getAgentSpec("harbor_tape_desk");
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

test("Harbor Tape Records: quote, confirmation details, version refusal, and sly_data hold code work", () => {
  const q = App.page.quoteMaster({
    trackId: "TRK-01",
    usageTier: "festival_doc",
    durationSec: 45,
    territory: "worldwide",
    termYears: 3,
    includeStems: true,
  });
  assert.equal(q.ok, true);
  assert.equal(q.feeUsd, 450);
  assert.equal(q.stemsFeeUsd, 75);
  assert.equal(q.totalMasterQuotedUsd, 525);

  const state = App.page.getState();
  const badVer = App.page.reserveLocalOption({
    expectedVersion: state.version + 5,
    productionEntity: "Northlight Pictures",
    contactEmail: "clearances@northlight.example",
  });
  assert.equal(badVer.ok, false);

  const details = AssistantMount.reviewDetails("reserve_local_master_option", {
    expectedVersion: state.version,
    productionEntity: "Northlight Pictures",
    contactEmail: "clearances@northlight.example",
  });
  assert.equal(details.refusal, undefined);
  assert.match(details.Track, /Harbor Fog/);

  const res = App.page.reserveLocalOption({
    expectedVersion: state.version,
    productionEntity: "Northlight Pictures",
    contactEmail: "clearances@northlight.example",
  });
  assert.equal(res.ok, true);
  assert.match(res.sly_data.master_hold_code, /^HT-OPT-\d+$/);
});

test("Harbor Tape Records: bridge shares public reads ('*') and restricts hold_master_option to Hub origin", () => {
  const registry = new ActionRegistry();
  const scope = { base: BASE, network: "harbor_tape_master" };
  registerBridgeActions({ register: (def) => registry.register(scope, def) });
  const byName = new Map([...registry.entries.values()].map((e) => [e.name, e]));
  assert.deepEqual(byName.get("get_master_catalog").callerOrigins, ["*"]);
  assert.deepEqual(byName.get("quote_master_license").callerOrigins, ["*"]);
  assert.equal(byName.get("hold_master_option").confirmsInWindow, true);
  assert.equal(byName.get("hold_master_option").effect, "irreversible");
  assert.ok(!byName.get("hold_master_option").callerOrigins.includes("*"));
});
