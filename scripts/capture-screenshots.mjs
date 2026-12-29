#!/usr/bin/env node
/**
 * Captures 1440x900 retina screenshots of all 3 CueClear origins AND verifies the live
 * Zero-Key Cross-Origin Consent Card -> ActionBridgeClient -> MFN Reconciliation ->
 * ECDSA P-256 E&O Receipt -> 1-Byte Tamper Detection flow in real Google Chrome!
 */
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const UPSTREAM = path.resolve(ROOT, "../upstream-spec");
const SERVE_SITE = path.join(UPSTREAM, "skills/agentify-website/scripts/serve_site.mjs");
const SHOT_DIR = path.join(ROOT, "screenshots");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function waitForHttp(url, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.seq = 0;
    this.pending = new Map();
    this.consoleErrors = [];
    this.pageErrors = [];
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === "Runtime.exceptionThrown") {
        this.pageErrors.push(msg.params.exceptionDetails?.text || "Runtime exception");
      } else if (msg.method === "Console.messageAdded" && msg.params.message?.level === "error") {
        this.consoleErrors.push(msg.params.message.text);
      }
    });
    await this.send("Page.enable");
    await this.send("Runtime.enable");
    await this.send("Console.enable");
    await this.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 2,
      mobile: false,
    });
  }

  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async goto(url) {
    this.consoleErrors = [];
    this.pageErrors = [];
    await this.send("Page.navigate", { url });
    await new Promise((r) => setTimeout(r, 1200));
  }

  async evalJs(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(`JS Eval failed: ${res.exceptionDetails.text}`);
    }
    return res.result?.value;
  }

  async screenshot(filename, { fullPage = false } = {}) {
    const params = { format: "png", fromSurface: true };
    if (fullPage) {
      const metrics = await this.send("Page.getLayoutMetrics");
      params.clip = {
        x: 0,
        y: 0,
        width: 1440,
        height: Math.min(2600, Math.ceil(metrics.contentSize.height)),
        scale: 1,
      };
    }
    const { data } = await this.send("Page.captureScreenshot", params);
    const dest = path.join(SHOT_DIR, filename);
    await writeFile(dest, Buffer.from(data, "base64"));
    return dest;
  }

  close() {
    this.ws?.close();
  }
}

const servers = [
  spawn(process.execPath, [SERVE_SITE, path.join(ROOT, "sites/cueclear-desk"), "--port", "8080", "--open-as", "127.0.0.1"], { stdio: "ignore" }),
  spawn(process.execPath, [SERVE_SITE, path.join(ROOT, "sites/harbortape-records"), "--port", "8081", "--open-as", "localhost"], { stdio: "ignore" }),
  spawn(process.execPath, [SERVE_SITE, path.join(ROOT, "sites/cedarwire-pub"), "--host", "::1", "--port", "8083"], { stdio: "ignore" }),
];

const userDataDir = await mkdtemp(path.join(os.tmpdir(), "cueclear-chrome-"));
const debugPort = 9229;
let chromeProc = null;

try {
  await Promise.all([
    waitForHttp("http://127.0.0.1:8080/agent-manifest.json"),
    waitForHttp("http://localhost:8081/agent-manifest.json"),
    waitForHttp("http://[::1]:8083/agent-manifest.json"),
  ]);

  chromeProc = spawn(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    `--user-data-dir=${userDataDir}`,
    `--remote-debugging-port=${debugPort}`,
    "--window-size=1440,900",
    "about:blank",
  ], { stdio: "ignore" });

  await waitForHttp(`http://127.0.0.1:${debugPort}/json/version`);
  const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
  const pageTarget = targets.find((t) => t.type === "page");
  if (!pageTarget) throw new Error("No Chrome page target found");

  const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await cdp.connect();

  // 1. Origin A — CueClear Desk Hero & Zero-Key Studio
  await cdp.goto("http://127.0.0.1:8080/");
  const overflowA = await cdp.evalJs("document.documentElement.scrollWidth - window.innerWidth");
  await cdp.screenshot("01-origin-a-cueclear-desk.png");
  console.log(`Captured 01-origin-a-cueclear-desk.png (overflow=${overflowA}px, errors=${cdp.pageErrors.length})`);

  // 2. Trigger Consent Card #1 (Origin B Harbor Tape)
  await cdp.evalJs(`document.querySelector("#btn-run-two-origin").click(); document.querySelector("#inline-consent-card").scrollIntoView({block: "center"});`);
  await new Promise((r) => setTimeout(r, 400));
  const consentVisible = await cdp.evalJs(`!document.querySelector("#inline-consent-card").hidden && document.querySelector("#consent-peer-label").textContent`);
  await cdp.screenshot("02-origin-a-consent-card.png");
  console.log(`Captured 02-origin-a-consent-card.png (consent="${consentVisible}")`);

  // 3. Approve Origin B -> live ActionBridgeClient iframe -> Approve Origin C -> live ActionBridgeClient iframe!
  await cdp.evalJs(`document.querySelector("#btn-consent-allow").click();`);
  await new Promise((r) => setTimeout(r, 1500));
  const consent2 = await cdp.evalJs(`!document.querySelector("#inline-consent-card").hidden && document.querySelector("#consent-peer-label").textContent`);
  console.log(`Origin B live bridge completed -> Consent Card #2 shown: "${consent2}"`);
  await cdp.evalJs(`document.querySelector("#btn-consent-allow").click();`);
  await new Promise((r) => setTimeout(r, 1500));
  const bridgeStatus = await cdp.evalJs(`document.querySelector("#bridge-status-line").textContent`);
  console.log(`Live two-origin bridge status: ${bridgeStatus}`);

  // 4. Seal ECDSA P-256 E&O Packet & capture Verified Receipt
  await cdp.evalJs(`document.querySelector("#btn-seal-packet").click();`);
  await new Promise((r) => setTimeout(r, 700));
  await cdp.evalJs(`(() => { const el = document.querySelector("#reconcile"); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 88); })()`);
  await new Promise((r) => setTimeout(r, 350));
  const verifySummary = await cdp.evalJs(`document.querySelector("#packet-verify-summary").textContent`);
  await cdp.screenshot("03-origin-a-live-bridge-and-eo-receipt.png");
  console.log(`Captured 03-origin-a-live-bridge-and-eo-receipt.png (${verifySummary})`);

  // 5. Simulate 1-Byte Tamper & capture Tamper Detected state (scroll right to receipt area)
  await cdp.evalJs(`(() => { document.querySelector("#btn-tamper-toggle").click(); const el = document.querySelector("#sealed-packet-area"); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 220); })()`);
  await new Promise((r) => setTimeout(r, 500));
  const tamperSummary = await cdp.evalJs(`document.querySelector("#packet-verify-summary").textContent`);
  await cdp.screenshot("04-origin-a-tamper-detected.png");
  console.log(`Captured 04-origin-a-tamper-detected.png (${tamperSummary})`);

  // 6. Switch to TRK-02 Night Ferry (70% split gap) & capture Blocked state
  await cdp.evalJs(`(() => { document.querySelectorAll(".track-card")[1].click(); const el = document.querySelector("#reconcile"); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 88); })()`);
  await new Promise((r) => setTimeout(r, 400));
  const verdict2 = await cdp.evalJs(`document.querySelector("#verdict-headline").textContent`);
  await cdp.screenshot("05-origin-a-split-gap-blocked.png");
  console.log(`Captured 05-origin-a-split-gap-blocked.png (verdict="${verdict2}")`);

  // 7. Origin B — Harbor Tape Records
  await cdp.goto("http://localhost:8081/");
  const overflowB = await cdp.evalJs("document.documentElement.scrollWidth - window.innerWidth");
  await cdp.screenshot("06-origin-b-harbortape.png");
  console.log(`Captured 06-origin-b-harbortape.png (overflow=${overflowB}px, errors=${cdp.pageErrors.length})`);

  // 8. Origin C — Cedar & Wire Publishing
  await cdp.goto("http://[::1]:8083/");
  const overflowC = await cdp.evalJs("document.documentElement.scrollWidth - window.innerWidth");
  await cdp.screenshot("07-origin-c-cedarwire.png");
  console.log(`Captured 07-origin-c-cedarwire.png (overflow=${overflowC}px, errors=${cdp.pageErrors.length})`);

  if (overflowA > 0 || overflowB > 0 || overflowC > 0) {
    throw new Error(`Horizontal overflow detected: A=${overflowA}, B=${overflowB}, C=${overflowC}`);
  }
  if (!bridgeStatus.includes("LIVE 2-ORIGIN BRIDGE VERIFIED")) {
    throw new Error(`Expected live 2-origin bridge verification, got: ${bridgeStatus}`);
  }
  if (!verifySummary.startsWith("AUTHENTIC") || !tamperSummary.startsWith("TAMPER DETECTED")) {
    throw new Error(`Unexpected receipt states: valid="${verifySummary}", tamper="${tamperSummary}"`);
  }

  cdp.close();
  console.log("\nAll 7 screenshots captured & live cross-origin E2E flow verified cleanly!");
} finally {
  chromeProc?.kill("SIGTERM");
  for (const s of servers) s.kill("SIGTERM");
  await new Promise((r) => setTimeout(r, 500));
  await rm(userDataDir, { recursive: true, force: true }).catch(() => {});
}
