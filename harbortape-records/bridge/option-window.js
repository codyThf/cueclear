/**
 * Harbor Tape Records — Origin-Isolated Cross-Site Option Hold Window (confirmsInWindow: true).
 *
 * Opens directly on Harbor Tape Records' origin so the filmmaker's production entity and
 * contact email NEVER cross to the calling origin or any LLM prompt.
 * Returns only an opaque hold reference inside sly_data.master_hold_code.
 */
import { computeMasterQuote } from "../js/cuekit/clearance-engine.js";
import { HARBOR_TAPE_CATALOG, addUtcDays, findMasterTrack } from "../js/catalog-data.js";

export class OptionWindow {
  static CALLERS = [
    "https://codythf-cueclear-desk.netlify.app",
  ];

  static STYLE = `
body.option-window { margin: 0; background: #F3EFE7; color: #16233B; font-family: "Avenir Next", "SF Pro Text", system-ui, sans-serif; }
.option-window header { display: flex; justify-content: space-between; align-items: center; padding: 16px 24px; background: #16233B; color: #F3EFE7; }
.option-window .brand { font-family: "Iowan Old Style", Georgia, serif; font-size: 1.25rem; letter-spacing: 0.02em; }
.option-window .tag { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; opacity: 0.8; }
.option-window main { max-width: 580px; margin: 24px auto; padding: 0 20px 36px; }
.option-window .shell { background: rgba(22,35,59,0.06); border: 1px solid rgba(22,35,59,0.1); border-radius: 22px; padding: 6px; margin-bottom: 18px; }
.option-window .core { background: #FCFBF8; border-radius: 16px; padding: 20px 22px; box-shadow: inset 0 1px 0 rgba(255,255,255,0.9); }
.option-window h1 { font-family: "Iowan Old Style", Georgia, serif; font-size: 1.7rem; margin: 0 0 8px; }
.option-window .meta { font-size: 0.9rem; color: #475569; margin: 0 0 14px; line-height: 1.5; }
.option-window dl { display: grid; grid-template-columns: 140px 1fr; gap: 6px 14px; margin: 12px 0 0; font-size: 0.9rem; }
.option-window dt { color: #52627A; font-weight: 600; }
.option-window dd { margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.option-window label { display: block; font-size: 0.85rem; font-weight: 600; margin: 12px 0 4px; }
.option-window input { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 10px; border: 1px solid rgba(22,35,59,0.22); background: #FFFFFF; font: inherit; }
.option-window .error { color: #9F2A1A; font-weight: 600; font-size: 0.88rem; margin: 10px 0 0; }
.option-window .actions { display: flex; gap: 10px; margin-top: 18px; flex-wrap: wrap; }
.option-window button { border-radius: 999px; padding: 11px 22px; font-weight: 600; cursor: pointer; font-size: 0.9rem; border: none; }
.option-window button[type="submit"] { background: #16233B; color: #FCFBF8; }
.option-window button.secondary { background: transparent; color: #16233B; border: 1px solid rgba(22,35,59,0.3); }
.option-window .code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 1.65rem; font-weight: 700; color: #B5651D; margin: 8px 0; }
`;

  static definition() {
    return {
      name: "hold_master_option",
      description: "Place a 14-day master recording (℗) option hold in Harbor Tape Records' own confirmation window. The visitor enters production entity and email directly on Harbor Tape's origin (never ask for email in chat). Returns track, fee, expiry, and private master_hold_code via sly_data.",
      effect: "irreversible",
      availability: "bridge",
      callerOrigins: OptionWindow.CALLERS,
      confirmsInWindow: true,
      slyData: {
        writes: ["master_hold_code"],
      },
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
          includeStems: { type: "boolean", description: "Include isolated stems." },
          aiTrainingAllowed: { type: "boolean", description: "Request AI training rights." },
        },
      },
      execute: OptionWindow.run,
    };
  }

  static run(args, context) {
    const quote = computeMasterQuote(findMasterTrack(args.trackId), args);
    if (!quote.ok) {
      return quote;
    }
    if (quote.excluded) {
      return { ok: false, reason: `Refused by clause ${quote.exclusions[0].clauseId}: ${quote.exclusions[0].verbatim}` };
    }
    const expires = addUtcDays(quote.optionWindowDays);
    const state = {
      quote,
      expires,
      caller: OptionWindow.hostOf(context?.callerOrigin),
      done: false,
    };
    return new Promise((resolve) => OptionWindow.showForm(state, resolve));
  }

  static showForm(state, resolve) {
    state.resolve = resolve;
    document.title = "Harbor Tape Records — 14-Day Master Option Hold";
    const style = document.createElement("style");
    style.textContent = OptionWindow.STYLE;
    document.head.append(style);
    document.body.className = "option-window";

    const header = document.createElement("header");
    const brand = OptionWindow.el("span", "Harbor Tape Records (℗)", "brand");
    const tag = OptionWindow.el("span", "Origin-Isolated Hold Window", "tag");
    header.append(brand, tag);

    const main = document.createElement("main");
    const introShell = OptionWindow.shell([
      OptionWindow.el("h1", "Confirm 14-Day Master Option Hold"),
      OptionWindow.el("p", `Requested via ${state.caller}. Your production entity and contact email stay exclusively on Harbor Tape Records' origin — only an opaque hold code returns privately via sly_data.`, "meta"),
      OptionWindow.summary([
        ["Master (℗)", `${state.quote.title} — ${state.quote.artist}`],
        ["ISRC", state.quote.isrc],
        ["Usage Terms", `${state.quote.usageTier} · ${state.quote.durationSec}s · ${state.quote.territory} · ${state.quote.termYears} yrs`],
        ["Quoted Master Fee", `$${state.quote.totalMasterQuotedUsd} USD (MFN parity floor applies)`],
        ["Hold Window", `14 days — expires ${state.expires.iso}`],
      ]),
    ]);

    const form = document.createElement("form");
    form.noValidate = true;
    const err = OptionWindow.el("p", "", "error");
    err.hidden = true;
    const entityLabel = OptionWindow.el("label", "Production Entity / Filmmaker Name");
    entityLabel.htmlFor = "ht-entity";
    const entityInput = document.createElement("input");
    entityInput.id = "ht-entity";
    entityInput.name = "productionEntity";
    entityInput.placeholder = "e.g. Salt & Signal Documentary LLC";
    entityInput.maxLength = 100;

    const emailLabel = OptionWindow.el("label", "Licensing Contact Email (never leaves Harbor Tape)");
    emailLabel.htmlFor = "ht-email";
    const emailInput = document.createElement("input");
    emailInput.id = "ht-email";
    emailInput.name = "contactEmail";
    emailInput.type = "email";
    emailInput.placeholder = "clearances@production.example";
    emailInput.maxLength = 120;

    const actions = OptionWindow.el("div", "", "actions");
    const confirmBtn = OptionWindow.el("button", "Issue 14-Day Master Hold");
    confirmBtn.type = "submit";
    const cancelBtn = OptionWindow.el("button", "Cancel", "secondary");
    cancelBtn.type = "button";
    actions.append(confirmBtn, cancelBtn);
    form.append(entityLabel, entityInput, emailLabel, emailInput, err, actions);

    const formShell = OptionWindow.shell([form]);
    main.append(introShell, formShell);
    document.body.replaceChildren(header, main);
    entityInput.focus();

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (state.done) return;
      const entity = entityInput.value.trim();
      const email = emailInput.value.trim();
      if (entity.length < 2) {
        err.textContent = "Enter your production entity or creator name.";
        err.hidden = false;
        entityInput.focus();
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        err.textContent = "Enter a valid contact email address.";
        err.hidden = false;
        emailInput.focus();
        return;
      }
      state.done = true;
      const code = `HT-OPT-${Math.floor(2000 + Math.random() * 7999)}`;
      main.replaceChildren(OptionWindow.shell([
        OptionWindow.el("h1", "Master Option Hold Issued"),
        OptionWindow.el("p", code, "code"),
        OptionWindow.el("p", `${state.quote.title} (${state.quote.isrc}) held for ${entity} through ${state.expires.iso}. Your contact email stayed on Harbor Tape Records and was not returned to ${state.caller}.`, "meta"),
      ]));
      resolve({
        ok: true,
        status: "HELD_14_DAYS_DEMO",
        side: "master",
        trackId: state.quote.trackId,
        title: state.quote.title,
        isrc: state.quote.isrc,
        feeUsd: state.quote.totalMasterQuotedUsd,
        expiresOn: state.expires.iso,
        note: "14-day demo master option issued on Harbor Tape Records' origin. Hold code returned privately via sly_data.",
        sly_data: {
          master_hold_code: code,
        },
      });
    });

    cancelBtn.addEventListener("click", () => {
      if (state.done) return;
      state.done = true;
      main.replaceChildren(OptionWindow.shell([
        OptionWindow.el("h1", "Hold Cancelled"),
        OptionWindow.el("p", `No master option was recorded. Closing window and returning to ${state.caller}.`, "meta"),
      ]));
      resolve({ ok: false, reason: "The visitor cancelled the master option hold in Harbor Tape Records' window." });
    });
  }

  static shell(children) {
    const outer = OptionWindow.el("div", "", "shell");
    const inner = OptionWindow.el("div", "", "core");
    inner.append(...children);
    outer.append(inner);
    return outer;
  }

  static summary(pairs) {
    const dl = document.createElement("dl");
    for (const [k, v] of pairs) {
      dl.append(OptionWindow.el("dt", k), OptionWindow.el("dd", v));
    }
    return dl;
  }

  static hostOf(origin) {
    try { return new URL(origin).host; } catch { return "another site"; }
  }

  static el(tag, text, cls = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
}
