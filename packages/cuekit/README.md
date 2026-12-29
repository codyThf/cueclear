# CueKit — Open Agentic Music Rights Desk Toolkit

Zero-dependency MIT toolkit powering **CueClear** so any independent record label, songwriter collective, or game composer can publish a WWAW MVP Profile 0.3 conforming sync-clearance website with zero middleman fees.

## Contents

- `clearance-engine.js` — Deterministic Master (`℗`) + Publishing (`©`) fee calculators, 100% split-sheet completeness checks, Most-Favored-Nation (MFN) parity reconciliation, private vault leak detector, and Web Crypto ECDSA P-256 / SHA-256 packet signing.
- `clearance-verifier.js` — Standalone packet verifier (`verifyClearancePacket`) + `<cueclear-receipt>` Web Component for broadcasters, distributors, and E&O insurers.
- `cuekit-build.mjs` — CLI that turns a single `rights-catalog.json` into a CORS-ready WWAW MVP 0.3 bundle (`agent-manifest.json`, `<network>.hocon`, `links.json`, `catalog.json`, `_headers`).

## Quickstart

```shell
node packages/cuekit/cuekit-build.mjs packages/cuekit/example-catalog.json --out /tmp/my-rights-desk
```
