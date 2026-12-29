/**
 * Harbor Tape Records Master Recording (℗) Catalog & Date Helpers.
 * Matches catalog.json exactly so static browser pages, bridge frames, and Node tests share one source.
 */
export const HARBOR_TAPE_CATALOG = {
  organization: "Harbor Tape Records",
  side: "master",
  catalogVersion: "2026.12",
  currency: "USD",
  defaultOptionDays: 14,
  contact: "licensing@harbortape.example",
  address: "Pier 14 Analog Press, Portland, ME",
  works: [
    {
      trackId: "TRK-01",
      title: "Harbor Fog",
      artist: "Sora & The Slipway",
      isrc: "USHTR2600101",
      bpm: 88,
      key: "D minor",
      durationFullSec: 214,
      mood: "Warm analog Rhodes, distant harbor swell, brushed snare",
      labelName: "Harbor Tape Records",
      masterControlPct: 100,
      baseMasterFeeUsd: 450,
      stemsAvailable: true,
      stemsSurchargeUsd: 75,
      mfnRequired: true,
      optionWindowDays: 14,
      excludedUsageTiers: [],
      excludedTerritories: [],
      noAiTrainingClause: {
        id: "HT-CL-AI-01",
        verbatim: "Master recording USHTR2600101 may not be ingested into generative AI training datasets or voice/timbre cloning models.",
      },
      mandatoryClauses: [
        {
          id: "HT-CL-MFN",
          verbatim: "Master fee is subject to Most-Favored-Nation (MFN) parity with 100% of the underlying musical composition fee.",
        },
        {
          id: "HT-CL-CRED",
          verbatim: "End-crawl credit required: \"Harbor Fog\" performed by Sora & The Slipway, courtesy of Harbor Tape Records (℗ 2026).",
        },
      ],
    },
    {
      trackId: "TRK-02",
      title: "Night Ferry",
      artist: "Maren Okafor",
      isrc: "USHTR2600102",
      bpm: 96,
      key: "F# minor",
      durationFullSec: 198,
      mood: "Pulse bass, bowed cello drone, nocturnal ferry deck hum",
      labelName: "Harbor Tape Records",
      masterControlPct: 100,
      baseMasterFeeUsd: 350,
      stemsAvailable: true,
      stemsSurchargeUsd: 60,
      mfnRequired: true,
      optionWindowDays: 14,
      excludedUsageTiers: [],
      excludedTerritories: [],
      noAiTrainingClause: {
        id: "HT-CL-AI-02",
        verbatim: "Master recording USHTR2600102 prohibits ingestion into machine-learning audio training sets.",
      },
      mandatoryClauses: [
        {
          id: "HT-CL-MFN",
          verbatim: "Master fee is subject to Most-Favored-Nation (MFN) parity with 100% of the underlying musical composition fee.",
        },
      ],
    },
    {
      trackId: "TRK-03",
      title: "Glass Pier",
      artist: "Velvet Meridian",
      isrc: "USHTR2600103",
      bpm: 112,
      key: "A minor",
      durationFullSec: 236,
      mood: "Widescreen tape arpeggio, crisp acoustic guitar harmonics",
      labelName: "Harbor Tape Records",
      masterControlPct: 100,
      baseMasterFeeUsd: 570,
      stemsAvailable: true,
      stemsSurchargeUsd: 90,
      mfnRequired: true,
      optionWindowDays: 14,
      excludedUsageTiers: [],
      excludedTerritories: [],
      noAiTrainingClause: {
        id: "HT-CL-AI-03",
        verbatim: "Master recording USHTR2600103 prohibits generative AI training or synthetic vocal extraction.",
      },
      mandatoryClauses: [
        {
          id: "HT-CL-MFN",
          verbatim: "Master fee is subject to Most-Favored-Nation (MFN) parity with 100% of the underlying musical composition fee.",
        },
      ],
    },
    {
      trackId: "TRK-04",
      title: "Static Over Kowloon",
      artist: "Tidewater Electric",
      isrc: "USHTR2600104",
      bpm: 124,
      key: "C minor",
      durationFullSec: 182,
      mood: "Neon modular synth drive, crisp cassette saturation",
      labelName: "Harbor Tape Records",
      masterControlPct: 100,
      baseMasterFeeUsd: 420,
      stemsAvailable: false,
      stemsSurchargeUsd: 0,
      mfnRequired: true,
      optionWindowDays: 14,
      excludedUsageTiers: [],
      excludedTerritories: [],
      noAiTrainingClause: {
        id: "HT-CL-AI-04",
        verbatim: "Master recording USHTR2600104 prohibits generative AI training or stem resynthesis.",
      },
      mandatoryClauses: [
        {
          id: "HT-CL-MFN",
          verbatim: "Master fee is subject to Most-Favored-Nation (MFN) parity with 100% of the underlying musical composition fee.",
        },
      ],
    },
  ],
};

export function findMasterTrack(trackId) {
  return HARBOR_TAPE_CATALOG.works.find((w) => w.trackId === trackId) || null;
}

export function formatIsoAndWeekday(date = new Date()) {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const weekday = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
  return { iso: `${yyyy}-${mm}-${dd}`, label: weekday };
}

export function addUtcDays(days, baseDate = new Date()) {
  const next = new Date(baseDate.getTime() + days * 86400000);
  return formatIsoAndWeekday(next);
}
