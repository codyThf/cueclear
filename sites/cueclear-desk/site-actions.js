/**
 * CueClear Desk — Page-local WWAW Site Actions (website_* tools).
 */
import { App } from "./js/app.js";

export function registerActions(actions) {
  actions.register({
    name: "get_workbench_state",
    description: "Read the staged CueClear cue, sanitized outbound clearance brief (<140 chars), deterministic MFN/split-sheet reconciliation verdict, boolean budget fit (cap stays sealed), available tracks, and partner site links. Changes nothing. Call before answering or sealing a packet.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => App.page.getWorkbenchState(),
  });

  actions.register({
    name: "configure_cue",
    description: "Stage a track and licensing parameters (usageTier, durationSec, territory, termYears, includeStems, aiTrainingAllowed) on the CueClear workbench. Call only when the visitor asks to switch tracks or change cue parameters.",
    effect: "write",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["trackId"],
      properties: {
        trackId: { type: "string", enum: App.trackIds(), description: "Track id from get_workbench_state." },
        usageTier: { type: "string", enum: ["festival_doc", "indie_film", "podcast_series", "indie_game", "commercial_ad"], description: "Production usage tier." },
        durationSec: { type: "integer", enum: [15, 30, 45, 60], description: "Cue duration in seconds." },
        territory: { type: "string", enum: ["worldwide", "north_america", "eu_uk", "apac"], description: "License territory." },
        termYears: { type: "integer", enum: [2, 3, 5, 10], description: "License term in years." },
        includeStems: { type: "boolean", description: "Request isolated audio stems." },
        aiTrainingAllowed: { type: "boolean", description: "Request AI model training rights." },
      },
    },
    execute: (args) => App.page.configureCue(args),
  });

  actions.register({
    name: "reconcile_cue",
    description: "Run deterministic MFN parity, 100% composition split-sheet verification, exclusion conflict check, and private local budget fit check (without revealing the budget cap). Changes nothing on the page.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["trackId"],
      properties: {
        trackId: { type: "string", enum: App.trackIds(), description: "Track id to reconcile." },
        usageTier: { type: "string", enum: ["festival_doc", "indie_film", "podcast_series", "indie_game", "commercial_ad"], description: "Usage tier." },
        durationSec: { type: "integer", enum: [15, 30, 45, 60], description: "Cue duration in seconds." },
        territory: { type: "string", enum: ["worldwide", "north_america", "eu_uk", "apac"], description: "Territory." },
        termYears: { type: "integer", enum: [2, 3, 5, 10], description: "Term in years." },
        masterFeeUsd: { type: "number", minimum: 0, maximum: 100000, description: "Optional master quote USD returned by Harbor Tape Records." },
        pubFee100PctUsd: { type: "number", minimum: 0, maximum: 100000, description: "Optional 100% composition quote USD returned by Cedar & Wire Publishing." },
        includeStems: { type: "boolean", description: "Include stems surcharge." },
        aiTrainingAllowed: { type: "boolean", description: "Include AI training flag." },
      },
    },
    execute: (args) => App.page.reconcileWithQuotes(args),
  });

  actions.register({
    name: "seal_clearance_packet",
    description: "Cryptographically seal an ECDSA P-256 + SHA-256 E&O Clearance Packet for the currently staged cue. Call get_workbench_state in this same turn for expectedVersion and trackId. Asks the visitor to confirm in a browser dialog before sealing.",
    effect: "irreversible",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["expectedVersion", "trackId"],
      properties: {
        expectedVersion: { type: "integer", minimum: 1, description: "Latest version number from get_workbench_state in this turn." },
        trackId: { type: "string", enum: App.trackIds(), description: "Currently staged trackId from get_workbench_state." },
        certificationNote: { type: "string", maxLength: 240, description: "Short supervisor certification note to stamp on the E&O packet." },
      },
    },
    execute: (args) => App.page.sealClearancePacket(args),
  });
}
