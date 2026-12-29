#!/usr/bin/env node
/**
 * Full Local Conformance Verification Harness for CueClear:
 *  1. Runs build-all.mjs --check across all 3 sites
 *  2. Runs all Node 22 unit + integration tests
 *  3. Boots all 3 isolated local origins
 *  4. Runs upstream check_partner.mjs cross-origin checks
 *  5. Runs the EXACT official Stage 1 judges' validator (conformance/check_site.mjs --local-site)
 *     in headless Chrome against ALL THREE origins!
 */
import { execFileSync, spawn } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const UPSTREAM = path.resolve(ROOT, "../upstream-spec");
const SERVE_SITE = path.join(UPSTREAM, "skills/agentify-website/scripts/serve_site.mjs");
const CHECK_PARTNER = path.join(UPSTREAM, "skills/agentify-website/scripts/check_partner.mjs");
const CHECK_SITE = path.join(UPSTREAM, "conformance/check_site.mjs");

async function waitForUrl(url, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // keep waiting
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

const servers = [
  spawn(process.execPath, [SERVE_SITE, path.join(ROOT, "sites/cueclear-desk"), "--port", "8080", "--open-as", "127.0.0.1"], { stdio: "ignore" }),
  spawn(process.execPath, [SERVE_SITE, path.join(ROOT, "sites/harbortape-records"), "--port", "8081", "--open-as", "localhost"], { stdio: "ignore" }),
  spawn(process.execPath, [SERVE_SITE, path.join(ROOT, "sites/cedarwire-pub"), "--host", "::1", "--port", "8083"], { stdio: "ignore" }),
];

let failed = false;
try {
  console.log("Step 1/4: Checking compiled networks and manifests…");
  execFileSync(process.execPath, [path.join(ROOT, "scripts/build-all.mjs"), "--check"], { stdio: "inherit" });

  console.log("\nStep 2/4: Running unit & integration test suites…");
  execFileSync(process.execPath, ["--test", "packages/cuekit/*.test.mjs", "sites/cueclear-desk/tests/*.test.mjs", "sites/harbortape-records/tests/*.test.mjs", "sites/cedarwire-pub/tests/*.test.mjs"], {
    cwd: ROOT,
    stdio: "inherit",
  });

  await Promise.all([
    waitForUrl("http://127.0.0.1:8080/agent-manifest.json"),
    waitForUrl("http://localhost:8081/agent-manifest.json"),
    waitForUrl("http://[::1]:8083/agent-manifest.json"),
  ]);

  console.log("\nStep 3/4: Running cross-origin check_partner.mjs probes…");
  const partnerChecks = [
    ["http://localhost:8081/harbor_tape_master", "--origin", "http://127.0.0.1:8080"],
    ["http://[::1]:8083/cedar_wire_publishing", "--origin", "http://127.0.0.1:8080"],
    ["http://127.0.0.1:8080/cueclear_desk"],
  ];
  for (const args of partnerChecks) {
    execFileSync(process.execPath, [CHECK_PARTNER, ...args], { stdio: "inherit" });
  }

  console.log("\nStep 4/4: Running official Stage 1 conformance/check_site.mjs (Chrome) on all 3 origins…");
  const origins = [
    { name: "Origin A — CueClear Desk", url: "http://127.0.0.1:8080/" },
    { name: "Origin B — Harbor Tape Records", url: "http://localhost:8081/" },
    { name: "Origin C — Cedar & Wire Publishing", url: "http://[::1]:8083/" },
  ];
  for (const origin of origins) {
    console.log(`\n------------------------------------------------------------`);
    console.log(`CHECKING: ${origin.name} (${origin.url})`);
    console.log(`------------------------------------------------------------`);
    execFileSync(process.execPath, [CHECK_SITE, origin.url, "--local-site"], { stdio: "inherit" });
  }
} catch (error) {
  failed = true;
  console.error(`\nVerification failed: ${error.message}`);
} finally {
  for (const child of servers) {
    child.kill("SIGTERM");
  }
}

if (failed) {
  process.exit(1);
}
console.log("\nALL 3 CUECLEAR ORIGINS PASSED BUILD, TESTS, PARTNER PROBES & OFFICIAL STAGE 1 CONFORMANCE!");
