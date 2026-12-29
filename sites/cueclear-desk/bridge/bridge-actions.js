/**
 * CueClear Desk — Cross-Origin Action Bridge (bridge-actions.js).
 * Shares a public read-only view of get_workbench_state (catalog overview + protocol specs,
 * strictly excluding any visitor's private vault, budget cap, or cue sheet drafts).
 */
import { TERRITORY_MULTIPLIERS, TERM_MULTIPLIERS, USAGE_TIERS } from "../js/cuekit/clearance-engine.js";

const PUBLIC_TRACKS = [
  { trackId: "TRK-01", title: "Harbor Fog", artist: "Sora & The Slipway", isrc: "USHTR2600101", iswc: "T-319.402.881-4" },
  { trackId: "TRK-02", title: "Night Ferry", artist: "Maren Okafor", isrc: "USHTR2600102", iswc: "T-319.402.912-9" },
  { trackId: "TRK-03", title: "Glass Pier", artist: "Velvet Meridian", isrc: "USHTR2600103", iswc: "T-319.403.004-2" },
  { trackId: "TRK-04", title: "Static Over Kowloon", artist: "Tidewater Electric", isrc: "USHTR2600104", iswc: "T-319.403.118-7" },
];

export function registerActions(actions) {
  actions.register({
    name: "get_workbench_state",
    description: "Read CueClear Desk's public music-clearance specification, supported tracks, usage tiers, territories, and E&O verification schema. Never exposes any visitor's private vault or budget cap. Changes nothing.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["*"],
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => ({
      desk: "CueClear Music Supervision Desk",
      scope: "public-bridge-read",
      packetSchema: "cueclear-eo-packet/v1",
      signatureAlgorithm: "ECDSA-P256-SHA256",
      tracks: PUBLIC_TRACKS,
      usageTiers: Object.keys(USAGE_TIERS),
      durationsSec: [15, 30, 45, 60],
      territories: Object.keys(TERRITORY_MULTIPLIERS),
      termsYears: Object.keys(TERM_MULTIPLIERS).map(Number),
      privacyGuarantee: "Visitor production vault, film title, script notes, and sealed budget cap stay strictly browser-local inside sly_data.",
    }),
  });
}
