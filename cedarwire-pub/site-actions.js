/**
 * Cedar & Wire Publishing — Page-local WWAW Site Actions.
 */
import { App } from "./js/app.js";

export function registerActions(actions) {
  actions.register({
    name: "get_composition_catalog",
    description: "Read Cedar & Wire Publishing's musical composition (©) registry (track ids, ISWCs, writer split sheets, controlledPct, base 100% sync fees, exclusion clauses), today's date, current draft version, and publishing page facts. Changes nothing.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => App.page.getState(),
  });

  actions.register({
    name: "quote_sync_license",
    description: "Compute a deterministic composition (©) sync quote, audit writer split completeness (controlledPct vs uncoveredPct), and check songwriter exclusion clauses. Changes nothing on the page.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["trackId", "usageTier", "durationSec", "territory", "termYears"],
      properties: {
        trackId: { type: "string", enum: App.trackIds(), description: "Composition track id from get_composition_catalog." },
        usageTier: { type: "string", enum: ["festival_doc", "indie_film", "podcast_series", "indie_game", "commercial_ad"], description: "Usage tier." },
        durationSec: { type: "integer", enum: [15, 30, 45, 60], description: "Cue duration in seconds." },
        territory: { type: "string", enum: ["worldwide", "north_america", "eu_uk", "apac"], description: "Territory." },
        termYears: { type: "integer", enum: [2, 3, 5, 10], description: "Term in years." },
        aiTrainingAllowed: { type: "boolean", description: "True only if requesting generative AI training rights." },
      },
    },
    execute: (args) => App.page.quoteSync(args),
  });

  actions.register({
    name: "prepare_sync_option",
    description: "Update the visible Composition Sync Calculator draft on this page. Call only when the visitor asks to stage a composition quote.",
    effect: "write",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["trackId", "usageTier", "durationSec", "territory", "termYears"],
      properties: {
        trackId: { type: "string", enum: App.trackIds(), description: "Composition track id." },
        usageTier: { type: "string", enum: ["festival_doc", "indie_film", "podcast_series", "indie_game", "commercial_ad"], description: "Usage tier." },
        durationSec: { type: "integer", enum: [15, 30, 45, 60], description: "Cue duration in seconds." },
        territory: { type: "string", enum: ["worldwide", "north_america", "eu_uk", "apac"], description: "Territory." },
        termYears: { type: "integer", enum: [2, 3, 5, 10], description: "Term in years." },
        aiTrainingAllowed: { type: "boolean", description: "Request AI training rights." },
      },
    },
    execute: (args) => App.page.prepareOption(args),
  });

  actions.register({
    name: "reserve_local_sync_option",
    description: "Place a 14-day demo composition (©) sync option hold for the staged 100%-controlled draft on this page. Call get_composition_catalog in this same turn for expectedVersion. Asks the visitor to confirm in a browser dialog first. Returns pub_hold_code privately in sly_data.",
    effect: "irreversible",
    slyData: {
      writes: ["pub_hold_code"],
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["expectedVersion", "productionEntity", "contactEmail"],
      properties: {
        expectedVersion: { type: "integer", minimum: 1, description: "Latest version from get_composition_catalog or prepare_sync_option." },
        productionEntity: { type: "string", minLength: 2, maxLength: 100, description: "Production company or creator name." },
        contactEmail: { type: "string", minLength: 5, maxLength: 120, description: "Sync contact email." },
      },
    },
    execute: (args) => App.page.reserveLocalOption(args),
  });
}
