#!/usr/bin/env node
/**
 * Serve all three CueClear origins simultaneously on 3 distinct local hostnames
 * so browser cookies & origins stay strictly isolated:
 *   - Origin A (CueClear Desk):          http://127.0.0.1:8080/
 *   - Origin B (Harbor Tape Records):    http://localhost:8081/
 *   - Origin C (Cedar & Wire Publishing): http://[::1]:8083/
 */
import { spawn } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SERVE_SITE = path.resolve(ROOT, "../upstream-spec/skills/agentify-website/scripts/serve_site.mjs");

const SERVERS = [
  { label: "Origin A (CueClear Desk)", args: [path.join(ROOT, "sites/cueclear-desk"), "--port", "8080", "--open-as", "127.0.0.1"] },
  { label: "Origin B (Harbor Tape ℗)", args: [path.join(ROOT, "sites/harbortape-records"), "--port", "8081", "--open-as", "localhost"] },
  { label: "Origin C (Cedar & Wire ©)", args: [path.join(ROOT, "sites/cedarwire-pub"), "--host", "::1", "--port", "8083"] },
];

const children = SERVERS.map(({ label, args }) => {
  const child = spawn(process.execPath, [SERVE_SITE, ...args], { stdio: "inherit" });
  child.on("exit", (code) => {
    if (code && code !== 0) {
      console.error(`${label} exited with code ${code}`);
    }
  });
  return child;
});

function shutdown() {
  for (const child of children) {
    child.kill("SIGTERM");
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
