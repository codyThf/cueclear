/**
 * Cedar & Wire Publishing — Origin-Isolated Cross-Site Sync Option Hold Window (confirmsInWindow: true).
 *
 * Refuses incomplete split sheets and prohibited clauses BEFORE opening the form.
 * Production entity & contact email remain strictly on Cedar & Wire's origin;
 * only an opaque hold reference returns inside sly_data.pub_hold_code.
 */
import { computeSyncQuote } from "../js/cuekit/clearance-engine.js";
import { CEDAR_WIRE_CATALOG, addUtcDays, findCompositionWork } from "../js/catalog-data.js";

export class OptionWindow {
  static CALLERS = [
    "https://codythf-cueclear-desk.netlify.app",
  ];

  static STYLE = `
body.option-window { margin: 0; background: #F6F6F0; color: #183A30; font-family: "Avenir Next", "SF Pro Text", system-ui, sans-serif; }
.option-window header { display: flex; justify-content: space-between; align-items: center; padding: 16px 24px; background: #183A30; color: #F6F6F0; }
.option-window .brand { font-family: "Iowan Old Style", Georgia, serif; font-size: 1.25rem; }
.option-window .tag { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; opacity: 0.85; }
.option-window main { max-width: 580px; margin: 24px auto; padding: 0 20px 36px; }
.option-window .shell { background: rgba(24,58,48,0.06); border: 1px solid rgba(24,58,48,0.12); border-radius: 22px; padding: 6px; margin-bottom: 18px; }
.option-window .core { background: #FFFFFF; border-radius: 16px; padding: 20px 22px; box-shadow: inset 0 1px 0 rgba(255,255,255,0.9); }
.option-window h1 { font-family: "Iowan Old Style", Georgia, serif; font-size: 1.7rem; margin: 0 0 8px; }
.option-window .meta { font-size: 0.9rem; color: #4A635A; margin: 0 0 14px; line-height: 1.5; }
.option-window dl { display: grid; grid-template-columns: 145px 1fr; gap: 6px 14px; margin: 12px 0 0; font-size: 0.9rem; }
.option-window dt { color: #4A635A; font-weight: 600; }
.option-window dd { margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.option-window label { display: block; font-size: 0.85rem; font-weight: 600; margin: 12px 0 4px; }
.option-window input { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 10px; border: 1px solid rgba(24,58,48,0.22); background: #FFFFFF; font: inherit; }
.option-window .error { color: #8B2620; font-weight: 600; font-size: 0.88rem; margin: 10px 0 0; }
.option-window .actions { display: flex; gap: 10px; margin-top: 18px; flex-wrap: wrap; }
.option-window button { border-radius: 999px; padding: 11px 22px; font-weight: 600; cursor: pointer; font-size: 0.9rem; border: none; }
.option-window button[type="submit"] { background: #183A30; color: #FFFFFF; }
.option-window button.secondary { background: transparent; color: #183A30; border: 1px solid rgba(24,58,48,0.3); }
.option-window .code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 1.65rem; font-weight: 700; color: #96641E; margin: 8px 0; }
`;

  static definition() {
    return {
      name: "hold_sync_option",
      description: "Place a 14-day musical composition (©) sync option hold in Cedar & Wire Publishing's own confirmation window. Refuses tracks with incomplete splits or prohibited clauses. Visitor enters entity and email directly on Cedar & Wire's origin (never ask for email in chat). Returns pub_hold_code privately via sly_data.",
      effect: "irreversible",
      availability: "bridge",
      callerOrigins: OptionWindow.CALLERS,
      confirmsInWindow: true,
      slyData: {
        writes: ["pub_hold_code"],
      },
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
          aiTrainingAllowed: { type: "boolean", description: "Request AI training rights." },
        },
      },
      execute: OptionWindow.run,
    };
  }

  static run(args, context) {
    const quote = computeSyncQuote(findCompositionWork(args.trackId), args);
    if (!quote.ok) return quote;
    if (quote.excluded) {
      return { ok: false, reason: `Refused by clause ${quote.exclusions[0].clauseId}: ${quote.exclusions[0].verbatim}` };
    }
    if (!quote.splitsComplete) {
      return { ok: false, reason: `Refused: Cedar & Wire represents only ${quote.controlledPct}% of composition splits (${quote.uncoveredPct}% external writer unrepresented).` };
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
    document.title = "Cedar & Wire Publishing — 14-Day Sync Option Hold";
    const style = document.createElement("style");
    style.textContent = OptionWindow.STYLE;
    document.head.append(style);
    document.body.className = "option-window";

    const header = document.createElement("header");
    header.append(
      OptionWindow.el("span", "Cedar & Wire Publishing (©)", "brand"),
      OptionWindow.el("span", "Origin-Isolated Sync Window", "tag"),
    );

    const main = document.createElement("main");
    const writersText = state.quote.splits.map((s) => `${s.writer} ${s.sharePct}%`).join(" · ");
    const introShell = OptionWindow.shell([
      OptionWindow.el("h1", "Confirm 14-Day Composition Sync Hold"),
      OptionWindow.el("p", `Requested via ${state.caller}. Your production entity and email remain strictly on Cedar & Wire Publishing's origin — only an opaque hold code returns privately via sly_data.`, "meta"),
      OptionWindow.summary([
        ["Composition (©)", `${state.quote.title} (${state.quote.iswc})`],
        ["Split Control", `100% Controlled (${writersText})`],
        ["Usage Terms", `${state.quote.usageTier} · ${state.quote.durationSec}s · ${state.quote.territory} · ${state.quote.termYears} yrs`],
        ["Sync Fee (100% ©)", `$${state.quote.fee100PctUsd} USD (MFN parity required)`],
        ["Hold Window", `14 days — expires ${state.expires.iso}`],
      ]),
    ]);

    const form = document.createElement("form");
    form.noValidate = true;
    const err = OptionWindow.el("p", "", "error");
    err.hidden = true;
    const entityLabel = OptionWindow.el("label", "Production Entity / Filmmaker Name");
    entityLabel.htmlFor = "cw-entity";
    const entityInput = document.createElement("input");
    entityInput.id = "cw-entity";
    entityInput.name = "productionEntity";
    entityInput.placeholder = "e.g. Salt & Signal Documentary LLC";
    entityInput.maxLength = 100;

    const emailLabel = OptionWindow.el("label", "Sync Contact Email (never leaves Cedar & Wire)");
    emailLabel.htmlFor = "cw-email";
    const emailInput = document.createElement("input");
    emailInput.id = "cw-email";
    emailInput.name = "contactEmail";
    emailInput.type = "email";
    emailInput.placeholder = "clearances@production.example";
    emailInput.maxLength = 120;

    const actions = OptionWindow.el("div", "", "actions");
    const confirmBtn = OptionWindow.el("button", "Issue 14-Day Sync Hold");
    confirmBtn.type = "submit";
    const cancelBtn = OptionWindow.el("button", "Cancel", "secondary");
    cancelBtn.type = "button";
    actions.append(confirmBtn, cancelBtn);
    form.append(entityLabel, entityInput, emailLabel, emailInput, err, actions);

    main.append(introShell, OptionWindow.shell([form]));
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
      const code = `CW-SYNC-${Math.floor(4000 + Math.random() * 5999)}`;
      main.replaceChildren(OptionWindow.shell([
        OptionWindow.el("h1", "Composition Sync Hold Issued"),
        OptionWindow.el("p", code, "code"),
        OptionWindow.el("p", `${state.quote.title} (${state.quote.iswc}, 100% ©) held for ${entity} through ${state.expires.iso}. Your email stayed exclusively on Cedar & Wire Publishing.`, "meta"),
      ]));
      resolve({
        ok: true,
        status: "HELD_14_DAYS_DEMO",
        side: "publishing",
        trackId: state.quote.trackId,
        title: state.quote.title,
        iswc: state.quote.iswc,
        fee100PctUsd: state.quote.fee100PctUsd,
        controlledPct: state.quote.controlledPct,
        expiresOn: state.expires.iso,
        note: "14-day demo publishing sync option issued on Cedar & Wire's origin. Hold code returned privately via sly_data.",
        sly_data: {
          pub_hold_code: code,
        },
      });
    });

    cancelBtn.addEventListener("click", () => {
      if (state.done) return;
      state.done = true;
      main.replaceChildren(OptionWindow.shell([
        OptionWindow.el("h1", "Sync Hold Cancelled"),
        OptionWindow.el("p", `No publishing option was recorded. Returning to ${state.caller}.`, "meta"),
      ]));
      resolve({ ok: false, reason: "The visitor cancelled the publishing hold in Cedar & Wire Publishing's window." });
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
