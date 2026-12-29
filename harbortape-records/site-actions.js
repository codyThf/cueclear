/**
 * Harbor Tape Records — Page-local WWAW Site Actions.
 * Exposes App.page operations as grounded website_* tools.
 */
import { App } from "./js/app.js";

export function registerActions(actions) {
  actions.register({
    name: "get_master_catalog",
    description: "Read the Harbor Tape Records master (℗) catalog (track ids, ISRCs, base master fees, stems availability, MFN & no-AI clauses), today's date, current draft version, and label page facts. Changes nothing. Call before answering catalog or pricing questions and before reserving a hold.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => App.page.getState(),
  });

  actions.register({
    name: "quote_master_license",
    description: "Calculate a deterministic master recording (℗) sync fee quote for a Harbor Tape track, checking stems and no-AI/territory exclusions. Changes nothing on the page.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["trackId", "usageTier", "durationSec", "territory", "termYears"],
      properties: {
        trackId: {
          type: "string",
          enum: App.trackIds(),
          description: "Master track id from get_master_catalog.",
        },
        usageTier: {
          type: "string",
          enum: ["festival_doc", "indie_film", "podcast_series", "indie_game", "commercial_ad"],
          description: "Production usage tier.",
        },
        durationSec: {
          type: "integer",
          enum: [15, 30, 45, 60],
          description: "Cue duration in seconds.",
        },
        territory: {
          type: "string",
          enum: ["worldwide", "north_america", "eu_uk", "apac"],
          description: "License territory.",
        },
        termYears: {
          type: "integer",
          enum: [2, 3, 5, 10],
          description: "License term in years.",
        },
        includeStems: {
          type: "boolean",
          description: "True if isolated audio stems are requested.",
        },
        aiTrainingAllowed: {
          type: "boolean",
          description: "True only if requesting generative AI training rights (prohibited by catalog clauses).",
        },
      },
    },
    execute: (args) => App.page.quoteMaster(args),
  });

  actions.register({
    name: "prepare_master_option",
    description: "Update the visible Master Quote Calculator draft on this page. Call only when the visitor asks to configure or stage a track quote on the page.",
    effect: "write",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["trackId", "usageTier", "durationSec", "territory", "termYears"],
      properties: {
        trackId: { type: "string", enum: App.trackIds(), description: "Master track id." },
        usageTier: { type: "string", enum: ["festival_doc", "indie_film", "podcast_series", "indie_game", "commercial_ad"], description: "Usage tier." },
        durationSec: { type: "integer", enum: [15, 30, 45, 60], description: "Cue duration in seconds." },
        territory: { type: "string", enum: ["worldwide", "north_america", "eu_uk", "apac"], description: "Territory." },
        termYears: { type: "integer", enum: [2, 3, 5, 10], description: "Term in years." },
        includeStems: { type: "boolean", description: "Include isolated stems." },
        aiTrainingAllowed: { type: "boolean", description: "Request AI training rights." },
      },
    },
    execute: (args) => App.page.prepareOption(args),
  });

  actions.register({
    name: "reserve_local_master_option",
    description: "Place a 14-day demo master option hold for the currently staged draft on this page. Call get_master_catalog in this same turn to read expectedVersion. Asks the visitor to confirm in a browser dialog before executing. Returns the hold code privately in sly_data.",
    effect: "irreversible",
    slyData: {
      writes: ["master_hold_code"],
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["expectedVersion", "productionEntity", "contactEmail"],
      properties: {
        expectedVersion: {
          type: "integer",
          minimum: 1,
          description: "Latest version number from get_master_catalog or prepare_master_option in this turn.",
        },
        productionEntity: {
          type: "string",
          minLength: 2,
          maxLength: 100,
          description: "Production company or creator name from the visitor.",
        },
        contactEmail: {
          type: "string",
          minLength: 5,
          maxLength: 120,
          description: "Licensing contact email from the visitor.",
        },
      },
    },
    execute: (args) => App.page.reserveLocalOption(args),
  });
}
