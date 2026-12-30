/**
 * Harbor Tape Records — Master Recording (℗) Desk Application Logic.
 * Shared App.page powers both the interactive label UI and website_* agent tools.
 */
import {
  TERRITORY_MULTIPLIERS,
  TERM_MULTIPLIERS,
  USAGE_TIERS,
  canonicalJson,
  computeMasterQuote,
  sha256Hex,
} from "./cuekit/clearance-engine.js";
import {
  HARBOR_TAPE_CATALOG,
  addUtcDays,
  findMasterTrack,
  formatIsoAndWeekday,
} from "./catalog-data.js";

export class App {
  static CATALOG = HARBOR_TAPE_CATALOG;

  static trackIds() {
    return HARBOR_TAPE_CATALOG.works.map((w) => w.trackId);
  }

  static today() {
    return formatIsoAndWeekday(new Date());
  }

  static async catalogDigest() {
    return sha256Hex(canonicalJson(HARBOR_TAPE_CATALOG));
  }

  static factsIn(doc) {
    const readText = (sel) => doc?.querySelector?.(sel)?.textContent?.trim() || "";
    return {
      labelName: HARBOR_TAPE_CATALOG.organization,
      address: readText("#label-address") || HARBOR_TAPE_CATALOG.address,
      contact: readText("#label-contact") || HARBOR_TAPE_CATALOG.contact,
      rightsScope: readText("#label-scope") || "Master recording (℗) rights only. Musical composition (©) must be cleared separately with the publisher.",
      optionPolicy: readText("#label-option-policy") || "14-day no-fee option holds; demo holds stay in browser memory with zero payment taken.",
    };
  }

  static catalogSummary() {
    return HARBOR_TAPE_CATALOG.works.map((w) => ({
      trackId: w.trackId,
      title: w.title,
      artist: w.artist,
      isrc: w.isrc,
      bpm: w.bpm,
      key: w.key,
      mood: w.mood,
      masterControlPct: w.masterControlPct,
      baseMasterFeeUsd: w.baseMasterFeeUsd,
      stemsAvailable: w.stemsAvailable,
      stemsSurchargeUsd: w.stemsSurchargeUsd,
      mfnRequired: w.mfnRequired,
      noAiTrainingClause: w.noAiTrainingClause,
    }));
  }

  constructor() {
    this.version = 1;
    this.holdSequence = 1040;
    // Pre-seeded active draft so visitors and Stage 1 checks can inspect and test immediately.
    this.draft = {
      trackId: "TRK-01",
      usageTier: "festival_doc",
      durationSec: 45,
      territory: "worldwide",
      termYears: 3,
      includeStems: false,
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
    const quote = this.quoteMaster(this.draft);
    return {
      today: App.today(),
      organization: HARBOR_TAPE_CATALOG.organization,
      side: "master",
      catalogSha256: this.catalogSha256,
      version: this.version,
      draft: { ...this.draft },
      currentQuote: quote,
      tracks: App.catalogSummary(),
      usageTiers: Object.keys(USAGE_TIERS),
      territories: Object.keys(TERRITORY_MULTIPLIERS),
      durationsSec: [15, 30, 45, 60],
      termsYears: Object.keys(TERM_MULTIPLIERS).map(Number),
      latestHoldPublic: this.latestHold
        ? {
            trackId: this.latestHold.trackId,
            title: this.latestHold.title,
            totalMasterQuotedUsd: this.latestHold.totalMasterQuotedUsd,
            expiresOn: this.latestHold.expiresOn,
            status: this.latestHold.status,
          }
        : null,
      pageFacts: App.factsIn(typeof document !== "undefined" ? document : null),
    };
  }

  quoteMaster(args) {
    const track = findMasterTrack(args.trackId);
    return computeMasterQuote(track, {
      usageTier: args.usageTier || "festival_doc",
      durationSec: Number(args.durationSec) || 45,
      territory: args.territory || "worldwide",
      termYears: Number(args.termYears) || 3,
      includeStems: Boolean(args.includeStems),
      aiTrainingAllowed: Boolean(args.aiTrainingAllowed),
    });
  }

  prepareOption(args) {
    const quote = this.quoteMaster(args);
    if (!quote.ok) {
      return { ok: false, reason: quote.reason, field: "trackId" };
    }
    this.draft = {
      trackId: quote.trackId,
      usageTier: quote.usageTier,
      durationSec: quote.durationSec,
      territory: quote.territory,
      termYears: quote.termYears,
      includeStems: Boolean(args.includeStems),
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
        reason: `Draft version mismatch (received ${args.expectedVersion}, current is ${this.version}). Read get_master_catalog again first.`,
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
        reason: "Enter a valid licensing contact email address.",
      };
    }
    const quote = this.quoteMaster(this.draft);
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
    const holdCode = `HT-OPT-${this.holdSequence}`;
    const record = {
      holdCode,
      trackId: check.quote.trackId,
      title: check.quote.title,
      isrc: check.quote.isrc,
      usageTier: check.quote.usageTier,
      durationSec: check.quote.durationSec,
      territory: check.quote.territory,
      termYears: check.quote.termYears,
      totalMasterQuotedUsd: check.quote.totalMasterQuotedUsd,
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
      isrc: record.isrc,
      totalMasterQuotedUsd: record.totalMasterQuotedUsd,
      expiresOn: record.expiresOn,
      version: this.version,
      note: "14-day demo master option recorded locally. No payment collected. Your hold code is returned privately via sly_data.",
      sly_data: {
        master_hold_code: holdCode,
      },
    };
  }

  clearFormError() {
    const el = typeof document !== "undefined" ? document.querySelector("#hold-error") : null;
    if (el) {
      el.textContent = "";
      el.hidden = true;
    }
  }

  bindUi() {
    if (typeof document === "undefined") {
      return;
    }
    const selTrack = document.querySelector("#quote-track");
    const selTier = document.querySelector("#quote-tier");
    const selDur = document.querySelector("#quote-duration");
    const selTerr = document.querySelector("#quote-territory");
    const selTerm = document.querySelector("#quote-term");
    const chkStems = document.querySelector("#quote-stems");
    const chkAi = document.querySelector("#quote-ai");
    const syncDraft = () => {
      this.prepareOption({
        trackId: selTrack?.value || "TRK-01",
        usageTier: selTier?.value || "festival_doc",
        durationSec: Number(selDur?.value || 45),
        territory: selTerr?.value || "worldwide",
        termYears: Number(selTerm?.value || 3),
        includeStems: Boolean(chkStems?.checked),
        aiTrainingAllowed: Boolean(chkAi?.checked),
      });
    };
    for (const control of [selTrack, selTier, selDur, selTerr, selTerm, chkStems, chkAi]) {
      control?.addEventListener("change", syncDraft);
    }

    const form = document.querySelector("#local-hold-form");
    form?.addEventListener("submit", (event) => {
      event.preventDefault();
      const entity = document.querySelector("#hold-entity")?.value || "";
      const email = document.querySelector("#hold-email")?.value || "";
      const res = this.reserveLocalOption({
        expectedVersion: this.version,
        productionEntity: entity,
        contactEmail: email,
      });
      const errEl = document.querySelector("#hold-error");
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
    if (typeof document === "undefined") {
      return;
    }
    const digestEl = document.querySelector("#catalog-sha256");
    if (digestEl && this.catalogSha256) {
      digestEl.textContent = `${this.catalogSha256.slice(0, 16)}…`;
      digestEl.title = this.catalogSha256;
    }

    const catalogList = document.querySelector("#master-catalog-rows");
    if (catalogList && typeof catalogList.replaceChildren === "function") {
      const rows = HARBOR_TAPE_CATALOG.works.map((w) => {
        const tr = document.createElement("tr");
        if (w.trackId === this.draft.trackId) {
          tr.className = "active-row";
        }
        const cells = [
          `${w.trackId}`,
          `${w.title} — ${w.artist}`,
          w.isrc,
          `$${w.baseMasterFeeUsd}`,
          w.stemsAvailable ? `Yes (+$${w.stemsSurchargeUsd})` : "Mix only",
          w.mfnRequired ? "MFN Parity" : "Standard",
        ];
        for (const text of cells) {
          const td = document.createElement("td");
          td.textContent = text;
          tr.append(td);
        }
        tr.addEventListener("click", () => {
          this.prepareOption({ ...this.draft, trackId: w.trackId });
        });
        return tr;
      });
      catalogList.replaceChildren(...rows);
    }

    const setVal = (sel, val) => {
      const el = document.querySelector(sel);
      if (el) el.value = String(val);
    };
    setVal("#quote-track", this.draft.trackId);
    setVal("#quote-tier", this.draft.usageTier);
    setVal("#quote-duration", this.draft.durationSec);
    setVal("#quote-territory", this.draft.territory);
    setVal("#quote-term", this.draft.termYears);
    const stemsEl = document.querySelector("#quote-stems");
    if (stemsEl) stemsEl.checked = Boolean(this.draft.includeStems);
    const aiEl = document.querySelector("#quote-ai");
    if (aiEl) aiEl.checked = Boolean(this.draft.aiTrainingAllowed);

    const quote = this.quoteMaster(this.draft);
    const quoteBox = document.querySelector("#live-master-quote");
    if (quoteBox && quote.ok) {
      const priceEl = document.querySelector("#quote-total-usd");
      const metaEl = document.querySelector("#quote-meta-line");
      const clauseEl = document.querySelector("#quote-clause-box");
      if (priceEl) {
        priceEl.textContent = quote.excluded ? "BLOCKED" : `$${quote.totalMasterQuotedUsd}`;
      }
      if (metaEl) {
        metaEl.textContent = quote.excluded
          ? `Clause conflict: ${quote.exclusions[0].clauseId}`
          : `${quote.title} (${quote.isrc}) · Base $${quote.feeUsd}${quote.stemsFeeUsd ? ` + $${quote.stemsFeeUsd} stems` : ""} · ℗ ${quote.controlledPct}% controlled · MFN parity`;
      }
      if (clauseEl) {
        clauseEl.textContent = quote.excluded
          ? quote.exclusions[0].verbatim
          : quote.clauseCitations.map((c) => `[${c.id}] ${c.verbatim}`).join(" ");
        clauseEl.dataset.state = quote.excluded ? "conflict" : "clear";
      }
    }

    const holdOut = document.querySelector("#latest-hold-receipt");
    if (holdOut) {
      if (this.latestHold) {
        holdOut.hidden = false;
        holdOut.textContent = `Active Demo Hold ${this.latestHold.holdCode} · ${this.latestHold.title} (${this.latestHold.isrc}) · $${this.latestHold.totalMasterQuotedUsd} · Expires ${this.latestHold.expiresOn} · Held for ${this.latestHold.productionEntity}`;
      } else {
        holdOut.hidden = true;
      }
    }
  }
}

App.page = new App();
if (typeof window !== "undefined") {
  void App.page.init();
}
