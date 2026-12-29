/**
 * Cedar & Wire Publishing — Cross-Origin Action Bridge (bridge-actions.js).
 * Shares public composition & split-sheet reads with every Open Agentic Website ("*"),
 * plus origin-isolated popup hold window (hold_sync_option) restricted to CueClear Desk.
 */
import { canonicalJson, computeSyncQuote, sha256Hex } from "../js/cuekit/clearance-engine.js";
import { CEDAR_WIRE_CATALOG, findCompositionWork, formatIsoAndWeekday } from "../js/catalog-data.js";
import { OptionWindow } from "./option-window.js";

class BridgeActions {
  static PUBLIC_CALLERS = ["*"];

  static registerActions(actions) {
    actions.register({
      name: "get_composition_catalog",
      description: "Read Cedar & Wire Publishing's public musical composition (©) registry, ISWCs, writer split sheets, controlledPct, base 100% fees, exclusion clauses, and SHA-256 catalog digest. Changes nothing.",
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
        organization: CEDAR_WIRE_CATALOG.organization,
        side: "publishing",
        catalogSha256: await sha256Hex(canonicalJson(CEDAR_WIRE_CATALOG)),
        works: CEDAR_WIRE_CATALOG.works.map((w) => {
          const controlledPct = w.splits.reduce((a, s) => a + (s.representedByPublisher ? s.sharePct : 0), 0);
          return {
            trackId: w.trackId,
            title: w.title,
            iswc: w.iswc,
            baseSyncFee100PctUsd: w.baseSyncFee100PctUsd,
            controlledPct,
            splitsComplete: controlledPct === 100,
            splits: w.splits,
            mfnRequired: w.mfnRequired,
            excludedUsageTiers: w.excludedUsageTiers,
          };
        }),
      }),
    });

    actions.register({
      name: "quote_sync_license",
      description: "Compute a deterministic Cedar & Wire Publishing composition (©) sync quote, writer split-sheet audit, MFN requirement, and verbatim exclusion clause check. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.PUBLIC_CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["trackId", "usageTier", "durationSec", "territory", "termYears"],
        properties: {
          trackId: { type: "string", enum: CEDAR_WIRE_CATALOG.works.map((w) => w.trackId), description: "Composition track id." },
          usageTier: { type: "string", enum: ["festival_doc", "indie_film", "podcast_series", "indie_game", "commercial_ad"], description: "Usage tier." },
          durationSec: { type: "integer", enum: [15, 30, 45, 60], description: "Cue duration in seconds." },
          territory: { type: "string", enum: ["worldwide", "north_america", "eu_uk", "apac"], description: "Territory." },
          termYears: { type: "integer", enum: [2, 3, 5, 10], description: "Term in years." },
          aiTrainingAllowed: { type: "boolean", description: "Request generative AI training rights." },
        },
      },
      execute: async (args) => {
        const quote = computeSyncQuote(findCompositionWork(args.trackId), args);
        if (!quote.ok) return quote;
        return {
          ...quote,
          catalogSha256: await sha256Hex(canonicalJson(CEDAR_WIRE_CATALOG)),
        };
      },
    });

    actions.register(OptionWindow.definition());
  }
}

export const registerActions = BridgeActions.registerActions;
