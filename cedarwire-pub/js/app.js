/**
 * Cedar & Wire Publishing — Composition (©) & Split-Sheet Desk Application.
 * Shared App.page powers both the interactive Folio Ledger UI and website_* tools.
 */
import {
  TERRITORY_MULTIPLIERS,
  TERM_MULTIPLIERS,
  USAGE_TIERS,
  canonicalJson,
  computeSyncQuote,
  sha256Hex,
} from "./cuekit/clearance-engine.js";
import {
  CEDAR_WIRE_CATALOG,
  addUtcDays,
  findCompositionWork,
  formatIsoAndWeekday,
} from "./catalog-data.js";

export class App {
  static CATALOG = CEDAR_WIRE_CATALOG;

  static trackIds() {
    return CEDAR_WIRE_CATALOG.works.map((w) => w.trackId);
  }

  static today() {
    return formatIsoAndWeekday(new Date());
  }

  static async catalogDigest() {
    return sha256Hex(canonicalJson(CEDAR_WIRE_CATALOG));
  }

  static factsIn(doc) {
    const readText = (sel) => doc?.querySelector?.(sel)?.textContent?.trim() || "";
    return {
      publisherName: CEDAR_WIRE_CATALOG.organization,
      address: readText("#pub-address") || CEDAR_WIRE_CATALOG.address,
      contact: readText("#pub-contact") || CEDAR_WIRE_CATALOG.contact,
      rightsScope: readText("#pub-scope") || "Musical composition (©) publishing rights only for represented writer shares. Master recording (℗) must be cleared separately.",
      mfnPolicy: readText("#pub-mfn-policy") || "100%-share Most-Favored-Nation parity applies with the matching master license; unrepresented co-writer shares are flagged explicitly.",
    };
  }

  static catalogSummary() {
    return CEDAR_WIRE_CATALOG.works.map((w) => {
      const controlledPct = w.splits.reduce((acc, s) => acc + (s.representedByPublisher ? s.sharePct : 0), 0);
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
        noAiTrainingClause: w.noAiTrainingClause,
      };
    });
  }

  constructor() {
    this.version = 1;
    this.holdSequence = 3100;
    // Pre-seeded clean 100%-split draft so visitors & Stage 1 checks work immediately.
    this.draft = {
      trackId: "TRK-01",
      usageTier: "festival_doc",
      durationSec: 45,
      territory: "worldwide",
      termYears: 3,
      aiTrainingAllowed: false,
    };
    this.latestHold = null;
    this.holdHistory = [];
    this.catalogSha256 = null;
  }

  async init() {
    this.catalogSha256 = await App.catalogDigest();
    this.bindUi();
    this.renderAll();
  }

  getState() {
    const quote = this.quoteSync(this.draft);
    return {
      today: App.today(),
      organization: CEDAR_WIRE_CATALOG.organization,
      side: "publishing",
      catalogSha256: this.catalogSha256,
      version: this.version,
      draft: { ...this.draft },
      currentQuote: quote,
      works: App.catalogSummary(),
      usageTiers: Object.keys(USAGE_TIERS),
      territories: Object.keys(TERRITORY_MULTIPLIERS),
      durationsSec: [15, 30, 45, 60],
      termsYears: Object.keys(TERM_MULTIPLIERS).map(Number),
      latestHoldPublic: this.latestHold
        ? {
            trackId: this.latestHold.trackId,
            title: this.latestHold.title,
            fee100PctUsd: this.latestHold.fee100PctUsd,
            controlledPct: this.latestHold.controlledPct,
            expiresOn: this.latestHold.expiresOn,
            status: this.latestHold.status,
          }
        : null,
      pageFacts: App.factsIn(typeof document !== "undefined" ? document : null),
    };
  }

  quoteSync(args) {
    const work = findCompositionWork(args.trackId);
    return computeSyncQuote(work, {
      usageTier: args.usageTier || "festival_doc",
      durationSec: Number(args.durationSec) || 45,
      territory: args.territory || "worldwide",
      termYears: Number(args.termYears) || 3,
      aiTrainingAllowed: Boolean(args.aiTrainingAllowed),
    });
  }

  prepareOption(args) {
    const quote = this.quoteSync(args);
    if (!quote.ok) {
      return { ok: false, reason: quote.reason, field: "trackId" };
    }
    this.draft = {
      trackId: quote.trackId,
      usageTier: quote.usageTier,
      durationSec: quote.durationSec,
      territory: quote.territory,
      termYears: quote.termYears,
      aiTrainingAllowed: Boolean(args.aiTrainingAllowed),
    };
    this.version += 1;
    this.clearFormError();
    this.renderAll();
    return {
      ok: true,
      version: this.version,
      draft: { ...this.draft },
      quote,
    };
  }

  checkLocalOption(args) {
    const expected = Number(args.expectedVersion);
    if (!Number.isInteger(expected) || expected !== this.version) {
      return {
        ok: false,
        field: "expectedVersion",
        reason: `Draft version mismatch (received ${args.expectedVersion}, current is ${this.version}). Read get_composition_catalog again first.`,
      };
    }
    const entity = String(args.productionEntity || "").trim();
    if (entity.length < 2 || entity.length > 100) {
      return {
        ok: false,
        field: "productionEntity",
        reason: "Enter a production entity name between 2 and 100 characters.",
      };
    }
    const email = String(args.contactEmail || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
      return {
        ok: false,
        field: "contactEmail",
        reason: "Enter a valid sync contact email address.",
      };
    }
    const quote = this.quoteSync(this.draft);
    if (!quote.ok) {
      return { ok: false, field: "trackId", reason: quote.reason };
    }
    if (quote.excluded) {
      return {
        ok: false,
        field: "usageTier",
        reason: `Refused by clause ${quote.exclusions[0].clauseId}: ${quote.exclusions[0].verbatim}`,
      };
    }
    if (!quote.splitsComplete) {
      return {
        ok: false,
        field: "trackId",
        reason: `Cannot issue 100% E&O sync hold: Cedar & Wire controls only ${quote.controlledPct}% (${quote.uncoveredPct}% unrepresented external writer).`,
      };
    }
    const expires = addUtcDays(quote.optionWindowDays);
    return {
      ok: true,
      entity,
      email,
      quote,
      expiresOn: expires.iso,
      expiresLabel: expires.label,
    };
  }

  reserveLocalOption(args) {
    const check = this.checkLocalOption(args);
    if (!check.ok) {
      return check;
    }
    this.holdSequence += 1;
    const holdCode = `CW-SYNC-${this.holdSequence}`;
    const record = {
      holdCode,
      trackId: check.quote.trackId,
      title: check.quote.title,
      iswc: check.quote.iswc,
      usageTier: check.quote.usageTier,
      durationSec: check.quote.durationSec,
      territory: check.quote.territory,
      termYears: check.quote.termYears,
      fee100PctUsd: check.quote.fee100PctUsd,
      controlledPct: check.quote.controlledPct,
      productionEntity: check.entity,
      contactEmail: check.email,
      expiresOn: check.expiresOn,
      status: "HELD_14_DAYS_DEMO",
    };
    this.latestHold = record;
    this.holdHistory.push(record);
    this.version += 1;
    this.clearFormError();
    this.renderAll();
    return {
      ok: true,
      status: record.status,
      trackId: record.trackId,
      title: record.title,
      iswc: record.iswc,
      fee100PctUsd: record.fee100PctUsd,
      controlledPct: record.controlledPct,
      expiresOn: record.expiresOn,
      version: this.version,
      note: "14-day demo publishing sync option recorded locally. No payment collected. Hold code returned privately via sly_data.",
      sly_data: {
        pub_hold_code: holdCode,
      },
    };
  }

  clearFormError() {
    const el = typeof document !== "undefined" ? document.querySelector("#sync-hold-error") : null;
    if (el) {
      el.textContent = "";
      el.hidden = true;
    }
  }

  bindUi() {
    if (typeof document === "undefined") return;
    const selTrack = document.querySelector("#sync-track");
    const selTier = document.querySelector("#sync-tier");
    const selDur = document.querySelector("#sync-duration");
    const selTerr = document.querySelector("#sync-territory");
    const selTerm = document.querySelector("#sync-term");
    const chkAi = document.querySelector("#sync-ai");
    const update = () => {
      this.prepareOption({
        trackId: selTrack?.value || "TRK-01",
        usageTier: selTier?.value || "festival_doc",
        durationSec: Number(selDur?.value || 45),
        territory: selTerr?.value || "worldwide",
        termYears: Number(selTerm?.value || 3),
        aiTrainingAllowed: Boolean(chkAi?.checked),
      });
    };
    for (const c of [selTrack, selTier, selDur, selTerr, selTerm, chkAi]) {
      c?.addEventListener("change", update);
    }

    const form = document.querySelector("#local-sync-form");
    form?.addEventListener("submit", (event) => {
      event.preventDefault();
      const res = this.reserveLocalOption({
        expectedVersion: this.version,
        productionEntity: document.querySelector("#sync-entity")?.value || "",
        contactEmail: document.querySelector("#sync-email")?.value || "",
      });
      const errEl = document.querySelector("#sync-hold-error");
      if (!res.ok) {
        if (errEl) {
          errEl.textContent = res.reason;
          errEl.hidden = false;
        }
        return;
      }
      form.reset();
    });
  }

  renderAll() {
    if (typeof document === "undefined") return;
    const digestEl = document.querySelector("#pub-sha256");
    if (digestEl && this.catalogSha256) {
      digestEl.textContent = `${this.catalogSha256.slice(0, 16)}…`;
      digestEl.title = this.catalogSha256;
    }

    const folio = document.querySelector("#split-folio-list");
    if (folio && typeof folio.replaceChildren === "function") {
      const cards = CEDAR_WIRE_CATALOG.works.map((w) => {
        const controlled = w.splits.reduce((a, s) => a + (s.representedByPublisher ? s.sharePct : 0), 0);
        const card = document.createElement("article");
        card.className = `folio-item${w.trackId === this.draft.trackId ? " active" : ""}`;
        card.addEventListener("click", () => this.prepareOption({ ...this.draft, trackId: w.trackId }));

        const head = document.createElement("div");
        head.className = "folio-head";
        const title = document.createElement("div");
        title.className = "folio-title";
        title.textContent = `${w.trackId} · ${w.title}`;
        const badge = document.createElement("span");
        badge.className = controlled === 100 ? "split-badge complete" : "split-badge gap";
        badge.textContent = controlled === 100 ? "100% Controlled" : `${controlled}% Only · ${100 - controlled}% Gap`;
        head.append(title, badge);

        const sub = document.createElement("div");
        sub.className = "folio-sub";
        sub.textContent = `ISWC ${w.iswc} · Base 100% Fee $${w.baseSyncFee100PctUsd}${w.excludedUsageTiers.length ? ` · Excludes: ${w.excludedUsageTiers.join(", ")}` : ""}`;

        const bar = document.createElement("div");
        bar.className = "split-bar";
        for (const s of w.splits) {
          const seg = document.createElement("div");
          seg.className = s.representedByPublisher ? "seg owned" : "seg external";
          seg.style.width = `${s.sharePct}%`;
          seg.title = `${s.writer}: ${s.sharePct}% (${s.administrator})`;
          bar.append(seg);
        }

        const legend = document.createElement("div");
        legend.className = "split-legend";
        legend.textContent = w.splits
          .map((s) => `${s.writer} ${s.sharePct}%${s.representedByPublisher ? "" : " [EXTERNAL]"}`)
          .join("  ·  ");

        card.append(head, sub, bar, legend);
        return card;
      });
      folio.replaceChildren(...cards);
    }

    const setVal = (sel, val) => {
      const el = document.querySelector(sel);
      if (el) el.value = String(val);
    };
    setVal("#sync-track", this.draft.trackId);
    setVal("#sync-tier", this.draft.usageTier);
    setVal("#sync-duration", this.draft.durationSec);
    setVal("#sync-territory", this.draft.territory);
    setVal("#sync-term", this.draft.termYears);
    const aiEl = document.querySelector("#sync-ai");
    if (aiEl) aiEl.checked = Boolean(this.draft.aiTrainingAllowed);

    const quote = this.quoteSync(this.draft);
    if (quote.ok) {
      const priceEl = document.querySelector("#sync-total-usd");
      const metaEl = document.querySelector("#sync-meta-line");
      const clauseEl = document.querySelector("#sync-clause-box");
      if (priceEl) {
        if (quote.excluded) {
          priceEl.textContent = "PROHIBITED";
        } else if (!quote.splitsComplete) {
          priceEl.textContent = `${quote.controlledPct}% GAP`;
        } else {
          priceEl.textContent = `$${quote.fee100PctUsd}`;
        }
      }
      if (metaEl) {
        metaEl.textContent = `${quote.title} (${quote.iswc}) · 100% Base $${quote.fee100PctUsd} · Controlled ${quote.controlledPct}% ($${quote.publisherProRataUsd} pro-rata) · MFN Parity`;
      }
      if (clauseEl) {
        if (quote.excluded) {
          clauseEl.textContent = `[${quote.exclusions[0].clauseId}] ${quote.exclusions[0].verbatim}`;
          clauseEl.dataset.state = "conflict";
        } else if (!quote.splitsComplete) {
          const miss = quote.unrepresentedWriters.map((w) => `${w.writer} (${w.sharePct}% via ${w.administrator})`).join("; ");
          clauseEl.textContent = `SPLIT GAP WARNING: ${quote.uncoveredPct}% unrepresented — ${miss}.`;
          clauseEl.dataset.state = "conflict";
        } else {
          clauseEl.textContent = quote.clauseCitations.map((c) => `[${c.id}] ${c.verbatim}`).join(" ");
          clauseEl.dataset.state = "clear";
        }
      }
    }

    const receipt = document.querySelector("#latest-sync-receipt");
    if (receipt) {
      if (this.latestHold) {
        receipt.hidden = false;
        receipt.textContent = `Active Demo Sync Hold ${this.latestHold.holdCode} · ${this.latestHold.title} (${this.latestHold.iswc}) · $${this.latestHold.fee100PctUsd} (100% ©) · Expires ${this.latestHold.expiresOn} · Held for ${this.latestHold.productionEntity}`;
      } else {
        receipt.hidden = true;
      }
    }
  }
}

App.page = new App();
if (typeof window !== "undefined") {
  void App.page.init();
}
