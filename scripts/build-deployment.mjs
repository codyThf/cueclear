#!/usr/bin/env node
/**
 * Build production deployment roots for 3 independent HTTPS origins (e.g. Cloudflare Pages / Netlify).
 *
 * Usage:
 *   node scripts/build-deployment.mjs \
 *     --hub https://cueclear-desk.pages.dev \
 *     --master https://harbortape-records.pages.dev \
 *     --pub https://cedarwire-pub.pages.dev \
 *     --out ./dist
 */
import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const UPSTREAM_BUILD = path.resolve(ROOT, "../upstream-spec/skills/agentify-website/scripts/build_network.mjs");

function parseArgs(argv) {
  const opts = {
    hub: "https://cueclear-desk.pages.dev",
    master: "https://harbortape-records.pages.dev",
    pub: "https://cedarwire-pub.pages.dev",
    out: path.join(ROOT, "dist"),
  };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === "--hub") opts.hub = argv[++i].replace(/\/$/, "");
    else if (key === "--master") opts.master = argv[++i].replace(/\/$/, "");
    else if (key === "--pub") opts.pub = argv[++i].replace(/\/$/, "");
    else if (key === "--out") opts.out = path.resolve(argv[++i]);
  }
  return opts;
}

const LOCAL_MAP = [
  ["http://127.0.0.1:8080", "hub"],
  ["http://localhost:8081", "master"],
  ["http://[::1]:8083", "pub"],
];

const SITES = [
  {
    name: "cueclear-desk",
    hocon: "cueclear_desk.hocon",
    rewriteFiles: ["index.html", "agent-manifest.json", "cueclear_desk.hocon", "js/peer-client.js"],
  },
  {
    name: "harbortape-records",
    hocon: "harbor_tape_master.hocon",
    rewriteFiles: ["agent-manifest.json", "harbor_tape_master.hocon", "bridge/option-window.js"],
  },
  {
    name: "cedarwire-pub",
    hocon: "cedar_wire_publishing.hocon",
    rewriteFiles: ["agent-manifest.json", "cedar_wire_publishing.hocon", "bridge/option-window.js"],
  },
];

const opts = parseArgs(process.argv.slice(2));
await rm(opts.out, { recursive: true, force: true });
await mkdir(opts.out, { recursive: true });

for (const site of SITES) {
  const src = path.join(ROOT, "sites", site.name);
  const dst = path.join(opts.out, site.name);
  await cp(src, dst, {
    recursive: true,
    filter: (p) => !p.includes(`${path.sep}tests`),
  });

  for (const rel of site.rewriteFiles) {
    const full = path.join(dst, rel);
    let text = await readFile(full, "utf8");
    for (const [localUrl, key] of LOCAL_MAP) {
      text = text.replaceAll(localUrl, opts[key]);
    }
    await writeFile(full, text);
  }

  execFileSync(process.execPath, [
    UPSTREAM_BUILD,
    path.join(dst, site.hocon),
    "--manifest",
    path.join(dst, "agent-manifest.json"),
  ], { stdio: "inherit" });

  await rm(path.join(dst, site.hocon));
}

console.log(`\nProduction bundles written to ${opts.out}:`);
console.log(`  Origin A (Hub):        ${opts.hub} -> ${path.join(opts.out, "cueclear-desk")}`);
console.log(`  Origin B (Master ℗):   ${opts.master} -> ${path.join(opts.out, "harbortape-records")}`);
console.log(`  Origin C (Pub ©):      ${opts.pub} -> ${path.join(opts.out, "cedarwire-pub")}`);
