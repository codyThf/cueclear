/**
 * CueKit Zero-Dependency E&O Clearance Packet Verifier & <cueclear-receipt> Web Component.
 *
 * Works identically in Node 22 and any modern browser:
 *  1. Verifies ECDSA P-256 (SHA-256) signature over canonical JSON payload
 *  2. Recomputes SHA-256 payloadHash (detects 1-byte tampering immediately)
 *  3. Deterministically replays MFN parity + 100% split-sheet + clause math
 */
import {
  base64UrlToBytes,
  canonicalJson,
  reconcileClearance,
  sha256Hex,
} from "./clearance-engine.js";

export async function verifyClearancePacket(packet) {
  const checks = [];
  if (!packet || packet.schema !== "cueclear-eo-packet/v1" || !packet.payload || !packet.integrity) {
    return {
      valid: false,
      reason: "Invalid CueClear E&O packet schema.",
      checks: [{ id: "schema", ok: false, detail: "Expected schema cueclear-eo-packet/v1 with payload and integrity." }],
    };
  }

  const canonical = canonicalJson(packet.payload);
  const recomputedHash = await sha256Hex(canonical);
  const hashMatches = recomputedHash === packet.integrity.payloadHash;
  checks.push({
    id: "sha256_payload",
    ok: hashMatches,
    detail: hashMatches
      ? `SHA-256 verified (${recomputedHash.slice(0, 16)}…)`
      : `TAMPER DETECTED: expected ${packet.integrity.payloadHash.slice(0, 16)}…, computed ${recomputedHash.slice(0, 16)}…`,
  });

  let sigValid = false;
  let sigDetail = "ECDSA P-256 signature verification failed.";
  try {
    const publicKey = await globalThis.crypto.subtle.importKey(
      "jwk",
      packet.integrity.publicJwk,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    const sigBytes = base64UrlToBytes(packet.integrity.signature);
    sigValid = await globalThis.crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      publicKey,
      sigBytes,
      new TextEncoder().encode(canonical),
    );
    sigDetail = sigValid
      ? "ECDSA P-256 cryptographic signature valid"
      : "ECDSA P-256 signature INVALID — payload bytes were modified after sealing.";
  } catch (error) {
    sigDetail = `Signature check error: ${error.message}`;
  }
  checks.push({ id: "ecdsa_p256", ok: sigValid, detail: sigDetail });

  // Deterministic math replay (independent of any private budget cap)
  const { request, masterQuote, syncQuote, reconciliation } = packet.payload;
  let mathOk = false;
  let mathDetail = "Missing embedded quotes for math replay.";
  if (request && masterQuote && syncQuote && reconciliation) {
    const replayed = reconcileClearance({
      request,
      masterQuote,
      syncQuote,
      sealedBudgetCapUsd: null,
      masterDigest: packet.payload.artifactDigests?.masterCatalogSha256,
      syncDigest: packet.payload.artifactDigests?.syncCatalogSha256,
      includeBudgetNumbers: false,
    });
    const mfnMatch = replayed.mfn.totalEffectiveUsd === reconciliation.mfn.totalEffectiveUsd;
    const splitMatch = replayed.splits.complete === reconciliation.splits.complete;
    const conflictMatch = replayed.conflicts.length === reconciliation.conflicts.length;
    mathOk = Boolean(replayed.ok && mfnMatch && splitMatch && conflictMatch);
    mathDetail = mathOk
      ? `Deterministic MFN ($${replayed.mfn.totalEffectiveUsd}) & split (${replayed.splits.publishingControlledPct}%) replay verified`
      : `Math mismatch: replayed $${replayed.mfn?.totalEffectiveUsd} vs claimed $${reconciliation.mfn?.totalEffectiveUsd}`;
  }
  checks.push({ id: "deterministic_math", ok: mathOk, detail: mathDetail });

  const allOk = checks.every((c) => c.ok);
  return {
    valid: allOk,
    recomputedHash,
    checks,
    reason: allOk ? "All cryptographic and deterministic clearance checks passed." : checks.find((c) => !c.ok)?.detail,
  };
}

/**
 * Drop-in <cueclear-receipt> Custom Element for third-party broadcasters / distributors.
 */
export function registerCueClearReceiptElement() {
  if (typeof globalThis.HTMLElement === "undefined" || !globalThis.customElements) {
    return;
  }
  if (globalThis.customElements.get("cueclear-receipt")) {
    return;
  }
  class CueClearReceiptElement extends globalThis.HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      this._packet = null;
    }

    set packet(value) {
      this._packet = value;
      void this.render();
    }

    get packet() {
      return this._packet;
    }

    async render() {
      if (!this._packet) {
        this.shadowRoot.textContent = "No CueClear packet loaded.";
        return;
      }
      const result = await verifyClearancePacket(this._packet);
      const wrap = document.createElement("div");
      wrap.style.cssText = [
        "font-family: ui-monospace, SFMono-Regular, Menlo, monospace",
        "font-size: 12px",
        "padding: 14px 16px",
        "border-radius: 14px",
        result.valid
          ? "background: #eef7f2; color: #164b35; border: 1px solid #96c9b2"
          : "background: #fdf0ee; color: #8c2419; border: 1px solid #e3a79f",
      ].join(";");
      const title = document.createElement("div");
      title.style.cssText = "font-weight: 700; margin-bottom: 6px; letter-spacing: 0.04em;";
      title.textContent = result.valid
        ? `VERIFIED E&O PACKET · ${this._packet.payload.packetId || "SEALED"}`
        : `TAMPER / INVALID PACKET · ${result.reason}`;
      const list = document.createElement("ul");
      list.style.cssText = "margin: 0; padding-left: 18px; line-height: 1.55;";
      for (const check of result.checks) {
        const li = document.createElement("li");
        li.textContent = `${check.ok ? "[PASS]" : "[FAIL]"} ${check.detail}`;
        list.append(li);
      }
      wrap.append(title, list);
      this.shadowRoot.replaceChildren(wrap);
    }
  }
  globalThis.customElements.define("cueclear-receipt", CueClearReceiptElement);
}
