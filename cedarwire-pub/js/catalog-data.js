/**
 * Cedar & Wire Publishing — Composition (©) & Split-Sheet Catalog.
 * Matches catalog.json exactly across browser UI, bridge iframe, and Node tests.
 */
export const CEDAR_WIRE_CATALOG = {
  organization: "Cedar & Wire Publishing",
  side: "publishing",
  catalogVersion: "2026.12",
  currency: "USD",
  defaultOptionDays: 14,
  contact: "sync@cedarwire.example",
  address: "Suite 4B Folio House, Toronto, ON",
  works: [
    {
      trackId: "TRK-01",
      title: "Harbor Fog",
      iswc: "T-319.402.881-4",
      publisherName: "Cedar & Wire Publishing",
      baseSyncFee100PctUsd: 500,
      mfnRequired: true,
      optionWindowDays: 14,
      splits: [
        { writer: "Maya Lin (SOCAN)", sharePct: 60, representedByPublisher: true, administrator: "Cedar & Wire Publishing" },
        { writer: "Joon Park (ASCAP)", sharePct: 40, representedByPublisher: true, administrator: "Cedar & Wire Publishing" },
      ],
      excludedUsageTiers: [],
      excludedTerritories: [],
      noAiTrainingClause: {
        id: "CW-CL-AI-01",
        verbatim: "Musical composition T-319.402.881-4 excludes generative AI training, lyric scraping, or derivative style cloning.",
      },
      mandatoryClauses: [
        {
          id: "CW-CL-MFN",
          verbatim: "Composition sync fee for 100% share carries strict Most-Favored-Nation (MFN) parity with the master recording license.",
        },
      ],
    },
    {
      trackId: "TRK-02",
      title: "Night Ferry",
      iswc: "T-319.402.912-9",
      publisherName: "Cedar & Wire Publishing",
      baseSyncFee100PctUsd: 380,
      mfnRequired: true,
      optionWindowDays: 14,
      splits: [
        { writer: "Maren Okafor (PRS)", sharePct: 70, representedByPublisher: true, administrator: "Cedar & Wire Publishing" },
        { writer: "D. Alvarez (External Estate)", sharePct: 30, representedByPublisher: false, administrator: "Alvarez Literary & Music Trust (External)" },
      ],
      excludedUsageTiers: [],
      excludedTerritories: [],
      noAiTrainingClause: {
        id: "CW-CL-AI-02",
        verbatim: "Musical composition T-319.402.912-9 prohibits generative AI model ingestion.",
      },
      mandatoryClauses: [
        {
          id: "CW-CL-SPLIT",
          verbatim: "Cedar & Wire controls 70% only. Licensee MUST independently clear the remaining 30% with Alvarez Literary & Music Trust before distribution.",
        },
      ],
    },
    {
      trackId: "TRK-03",
      title: "Glass Pier",
      iswc: "T-319.403.004-2",
      publisherName: "Cedar & Wire Publishing",
      baseSyncFee100PctUsd: 570,
      mfnRequired: true,
      optionWindowDays: 14,
      splits: [
        { writer: "Elena Vance (BMI)", sharePct: 50, representedByPublisher: true, administrator: "Cedar & Wire Publishing" },
        { writer: "Tariq Haddad (SOCAN)", sharePct: 50, representedByPublisher: true, administrator: "Cedar & Wire Publishing" },
      ],
      excludedUsageTiers: [],
      excludedTerritories: [],
      noAiTrainingClause: {
        id: "CW-CL-AI-03",
        verbatim: "Musical composition T-319.403.004-2 prohibits generative AI training or lyric synthesis.",
      },
      mandatoryClauses: [
        {
          id: "CW-CL-MFN",
          verbatim: "Composition sync fee carries Most-Favored-Nation (MFN) parity with master fee.",
        },
      ],
    },
    {
      trackId: "TRK-04",
      title: "Static Over Kowloon",
      iswc: "T-319.403.118-7",
      publisherName: "Cedar & Wire Publishing",
      baseSyncFee100PctUsd: 450,
      mfnRequired: true,
      optionWindowDays: 14,
      splits: [
        { writer: "Kelvin Leung (CASH)", sharePct: 55, representedByPublisher: true, administrator: "Cedar & Wire Publishing" },
        { writer: "Nadia Cho (CASH)", sharePct: 45, representedByPublisher: true, administrator: "Cedar & Wire Publishing" },
      ],
      excludedUsageTiers: ["commercial_ad"],
      excludedTerritories: [],
      exclusionClauses: {
        commercial_ad: {
          id: "CW-CL-04",
          verbatim: "Songwriter Charter Clause CW-CL-04: \"Static Over Kowloon\" (ISWC T-319.403.118-7) is restricted to narrative film, documentary, podcast, and game storytelling; paid commercial brand advertising synchronization is strictly prohibited.",
        },
      },
      noAiTrainingClause: {
        id: "CW-CL-AI-04",
        verbatim: "Musical composition T-319.403.118-7 prohibits generative AI model training.",
      },
      mandatoryClauses: [
        {
          id: "CW-CL-04",
          verbatim: "No commercial brand advertising synchronization permitted.",
        },
      ],
    },
  ],
};

export function findCompositionWork(trackId) {
  return CEDAR_WIRE_CATALOG.works.find((w) => w.trackId === trackId) || null;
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
