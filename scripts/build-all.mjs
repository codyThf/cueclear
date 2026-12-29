#!/usr/bin/env node
/**
 * Build (or --check) all three CueClear Open Agentic Web sites using the official
 * upstream build_network.mjs script, keeping CueKit modules synced cleanly.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const UPSTREAM_BUILD = path.resolve(ROOT, "../upstream-spec/skills/agentify-website/scripts/build_network.mjs");
const CHECK_MODE = process.argv.includes("--check");

const SITES = [
  { dir: "sites/cueclear-desk", hocon: "cueclear_desk.hocon" },
  { dir: "sites/harbortape-records", hocon: "harbor_tape_master.hocon" },
  { dir: "sites/cedarwire-pub", hocon: "cedar_wire_publishing.hocon" },
];

if (!CHECK_MODE) {
  for (const site of SITES) {
    const destDir = path.join(ROOT, site.dir, "js", "cuekit");
    mkdirSync(destDir, { recursive: true });
    for (const file of ["clearance-engine.js", "clearance-verifier.js"]) {
      copyFileSync(path.join(ROOT, "packages", "cuekit", file), path.join(destDir, file));
    }
  }
}

for (const site of SITES) {
  const siteRoot = path.join(ROOT, site.dir);
  const args = [
    UPSTREAM_BUILD,
    path.join(siteRoot, site.hocon),
    "--manifest",
    path.join(siteRoot, "agent-manifest.json"),
  ];
  if (CHECK_MODE) args.push("--check");
  console.log(`\n=== ${CHECK_MODE ? "CHECK" : "BUILD"}: ${site.dir} ===`);
  execFileSync(process.execPath, args, { stdio: "inherit" });
}
console.log(`\nAll 3 CueClear sites ${CHECK_MODE ? "checked cleanly" : "built cleanly"}.`);
