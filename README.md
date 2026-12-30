# CueClear — Federated Indie Music Sync & Split-Sheet Clearance Studio

**CueClear** is a 3-origin Open Agentic Web application (WWAW MVP Profile 0.3) that lets independent filmmakers, podcasters, and game studios clear **Master Recording (`℗`)** and **Musical Composition (`©`)** sync rights directly across independent label and publisher websites — with **0% middleman fees**, **deterministic MFN & 100% split-sheet math**, **browser-local sealed budget caps (`sly_data`)**, **origin-isolated popup option holds**, and **Web Crypto ECDSA P-256 + SHA-256 verifiable E&O Clearance Packets**.

## Live Production Deployment (3 Independent HTTPS Origins)

- **Origin A — CueClear Desk (Hub):** https://codythf-cueclear-desk.netlify.app/
- **Origin B — Harbor Tape Records (`℗` Master Rights):** https://codythf-harbortape.netlify.app/
- **Origin C — Cedar & Wire Publishing (`©` Split-Sheet Desk):** https://codythf-cedarwire.netlify.app/

## Architecture (3 Independent Origins)

| Origin | Site | Role | Network (2 Agents) |
|---|---|---|---|
| **Origin A (Hub)** | `sites/cueclear-desk` | Music Supervisor Workbench, Private Vault (`sly_data`), Web Audio Cue Preview, MFN Engine, ECDSA P-256 Sealer | `cueclear_desk` (`cueclear_supervisor` + `clearance_packet_officer`) |
| **Origin B (℗ Master)** | `sites/harbortape-records` | Indie Label Master Catalog, Stems, No-AI Clause, Origin Hold Window | `harbor_tape_master` (`harbor_tape_desk` + `master_option_clerk`) |
| **Origin C (© Publishing)** | `sites/cedarwire-pub` | Songwriter Co-op ISWC Split-Sheet Ledger, MFN Floor, Charter Exclusions, Origin Sync Window | `cedar_wire_publishing` (`cedar_wire_desk` + `sync_option_clerk`) |

## Zero-Key 10-Second Demo + Live Mozilla Otari / BYOK

- **Zero-Key Instant Cross-Origin Mode:** Open Origin A (`http://127.0.0.1:8080/`), select any of the 4 curated scenarios (*Harbor Fog* MFN Cleared, *Night Ferry* 70% Split-Gap E&O Block, *Glass Pier* Private Budget Cap Overrun, *Static Over Kowloon* Clause `CW-CL-04` Conflict), audition the procedural Web Audio synth preview, inspect the **Private Vault vs. Egress X-Ray (`<140` chars)**, click **Request Live Two-Origin Quotes**, approve the explicit Consent Cards for Origin B & Origin C (running real CORS SHA-256 verification + `ActionBridgeClient` hidden frames), trigger origin-isolated popup hold windows, and seal + 1-byte tamper-test an ECDSA P-256 E&O Clearance Packet!
- **Live BYOK / Mozilla Otari Mode:** Expand **⚙ AI model settings** in the embedded WWAW runtime (`#agent-app`), connect with Mozilla Otari (`alibaba/qwen3.8-flash`), OpenRouter, or any OpenAI-compatible BYOK provider, and coordinate both peer networks conversationally.

## Reusable Open-Source Building Block: `packages/cuekit/`

- `packages/cuekit/cuekit-build.mjs`: Turn one `rights-catalog.json` into a CORS-ready WWAW MVP 0.3 Rights Desk.
- `packages/cuekit/clearance-engine.js`: Zero-dependency deterministic Master/Sync calculator, MFN parity engine, split-sheet auditor, leak detector, and ECDSA P-256 signer.
- `packages/cuekit/clearance-verifier.js`: Drop-in `verifyClearancePacket()` and `<cueclear-receipt>` Web Component for distributors & E&O insurers.

## Local Run & Conformance Verification (Node 22 + Chrome)

```shell
# 1. Build all 3 sites via upstream build_network.mjs
npm run build

# 2. Run unit & integration tests
npm test

# 3. Serve all 3 isolated local origins (127.0.0.1:8080, localhost:8081, [::1]:8083)
npm run serve

# 4. Run full local conformance check (including official Stage 1 check_site.mjs in Chrome)
npm run verify

# 5. Generate production static bundles for 3 HTTPS origins (Cloudflare Pages / Netlify)
node scripts/build-deployment.mjs \
  --hub https://cueclear-desk.pages.dev \
  --master https://harbortape-records.pages.dev \
  --pub https://cedarwire-pub.pages.dev
```

## Privacy & Security Notes

- In BYOK mode, the assistant sends your messages and non-private workbench reads only to the LLM provider you select. After local testing, remove saved keys under **⚙ AI model settings → Advanced settings → Delete setup** and close the tab.
- Partner networks run locally in your browser on your chosen router/key only after you approve each Consent Card. Private Production Vault values (`sealedBudgetCapUsd`, unreleased title, script notes, email) are never placed into partner requests or E&O exports.
- Origin-isolated option hold windows (`bridge/option-window.js`) collect production entity & contact email directly on each rights holder's origin and return only opaque hold codes via explicit `sly_data` allow-lists (`master_hold_code`, `pub_hold_code`).
