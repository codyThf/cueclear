/**
 * Harbor Tape Records — Cross-Origin Action Bridge (bridge-actions.js).
 * Shares public catalog & deterministic master quote reads with every Open Agentic Website ("*"),
 * plus an origin-isolated popup hold window (hold_master_option) restricted to CueClear Desk.
 */
import { canonicalJson, computeMasterQuote, sha256Hex } from "../js/cuekit/clearance-engine.js";
import { HARBOR_TAPE_CATALOG, findMasterTrack, formatIsoAndWeekday } from "../js/catalog-data.js";
import { OptionWindow } from "./option-window.js";

class BridgeActions {
  static PUBLIC_CALLERS = ["*"];

  static registerActions(actions) {
    actions.register({
      name: "get_master_catalog",
      description: "Read Harbor Tape Records' public master recording (℗) catalog, ISRCs, base master fees, stems availability, MFN & no-AI clauses, and SHA-256 catalog digest. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.PUBLIC_CALLERS,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: async () => ({
        today: formatIsoAndWeekday(),
        organization: HARBOR_TAPE_CATALOG.organization,
        side: "master",
        catalogSha256: await sha256Hex(canonicalJson(HARBOR_TAPE_CATALOG)),
        tracks: HARBOR_TAPE_CATALOG.works.map((w) => ({
          trackId: w.trackId,
          title: w.title,
          artist: w.artist,
          isrc: w.isrc,
          masterControlPct: w.masterControlPct,
          baseMasterFeeUsd: w.baseMasterFeeUsd,
          stemsAvailable: w.stemsAvailable,
          stemsSurchargeUsd: w.stemsSurchargeUsd,
          mfnRequired: w.mfnRequired,
          noAiTrainingClause: w.noAiTrainingClause,
        })),
      }),
    });

    actions.register({
      name: "quote_master_license",
      description: "Compute a deterministic Harbor Tape Records master recording (℗) sync fee quote, stems surcharge, and clause checks. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.PUBLIC_CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["trackId", "usageTier", "durationSec", "territory", "termYears"],
        properties: {
          trackId: { type: "string", enum: HARBOR_TAPE_CATALOG.works.map((w) => w.trackId), description: "Master track id." },
          usageTier: { type: "string", enum: ["festival_doc", "indie_film", "podcast_series", "indie_game", "commercial_ad"], description: "Usage tier." },
          durationSec: { type: "integer", enum: [15, 30, 45, 60], description: "Cue duration in seconds." },
          territory: { type: "string", enum: ["worldwide", "north_america", "eu_uk", "apac"], description: "Territory." },
          termYears: { type: "integer", enum: [2, 3, 5, 10], description: "Term in years." },
          includeStems: { type: "boolean", description: "Include isolated audio stems." },
          aiTrainingAllowed: { type: "boolean", description: "Request generative AI training rights." },
        },
      },
      execute: async (args) => {
        const quote = computeMasterQuote(findMasterTrack(args.trackId), args);
        if (!quote.ok) return quote;
        return {
          ...quote,
          catalogSha256: await sha256Hex(canonicalJson(HARBOR_TAPE_CATALOG)),
        };
      },
    });

    actions.register(OptionWindow.definition());
  }
}

export const registerActions = BridgeActions.registerActions;
