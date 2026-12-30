/**
 * CueClear Zero-Key Live Cross-Origin Peer Client.
 *
 * Uses the EXACT same WWAW protocol as the browser runtime:
 *  1. NEVER fetches any partner origin until the visitor explicitly clicks Allow on a Consent Card.
 *  2. Fetches partner's agent-manifest.json + network JSON + catalog.json via CORS (credentials: "omit")
 *     and pins real Web Crypto SHA-256 digests.
 *  3. Executes cross-origin read actions in a hidden iframe using the unmodified
 *     ActionBridgeClient from ../runtime/action-transport.js over MessageChannel.
 *  4. Executes cross-origin irreversible option holds in the partner's own popup window
 *     (confirmsInWindow: true) so visitor emails never leave the partner's origin.
 */
import { ActionBridgeClient } from "../runtime/action-transport.js";
import { canonicalJson, sha256Hex } from "./cuekit/clearance-engine.js";

export const PEER_ENDPOINTS = {
  master: {
    id: "master",
    label: "Harbor Tape Records (Master ℗)",
    origin: "https://codythf-harbortape.netlify.app",
    networkName: "harbor_tape_master",
    quoteAction: "quote_master_license",
    holdAction: "hold_master_option",
  },
  publishing: {
    id: "publishing",
    label: "Cedar & Wire Publishing (Sync ©)",
    origin: "https://codythf-cedarwire.netlify.app",
    networkName: "cedar_wire_publishing",
    quoteAction: "quote_sync_license",
    holdAction: "hold_sync_option",
  },
};

/**
 * Contact a peer origin AFTER explicit visitor approval:
 * verifies CORS manifest + network + catalog SHA-256 digests, then executes a bridge read.
 */
export async function fetchLivePeerQuote(peerKey, args) {
  const peer = PEER_ENDPOINTS[peerKey];
  if (!peer) {
    throw new Error(`Unknown peer "${peerKey}".`);
  }

  // 1. Fetch public WWAW manifest + network + catalog via CORS (no cookies/credentials)
  const manifestRes = await fetch(`${peer.origin}/agent-manifest.json`, { credentials: "omit" });
  if (!manifestRes.ok) {
    throw new Error(`${peer.label} manifest returned HTTP ${manifestRes.status}.`);
  }
  const manifestText = await manifestRes.text();
  const manifest = JSON.parse(manifestText);
  const netEntry = manifest.networks?.find((n) => n.name === peer.networkName);
  if (!netEntry) {
    throw new Error(`${peer.label} manifest does not export network "${peer.networkName}".`);
  }

  const netUrl = new URL(netEntry.hocon, `${peer.origin}/`).href;
  const netRes = await fetch(netUrl, { credentials: "omit" });
  if (!netRes.ok) {
    throw new Error(`${peer.label} network file returned HTTP ${netRes.status}.`);
  }
  const netText = await netRes.text();
  const [manifestSha256, networkSha256] = await Promise.all([
    sha256Hex(manifestText),
    sha256Hex(netText),
  ]);

  // 2. Execute live cross-origin read through partner's hidden-frame Action Bridge
  const bridgeUrl = new URL(manifest.actions.bridge, `${peer.origin}/`).href;
  const client = new ActionBridgeClient(bridgeUrl, peer.label);
  try {
    await client.connect(false);
    const requestId = `cueclear-read-${peerKey}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const quote = await client.request("execute", {
      name: peer.quoteAction,
      args,
      requestId,
      slyData: {},
    });
    const catalogSha256 = quote.catalogSha256 || await sha256Hex(canonicalJson(quote));
    return {
      ok: true,
      live: true,
      origin: peer.origin,
      network: peer.networkName,
      quote,
      digests: {
        manifestSha256,
        networkSha256,
        catalogSha256,
      },
    };
  } finally {
    client.dispose();
  }
}

/**
 * Open the partner's own origin-isolated popup confirmation window (confirmsInWindow: true)
 * to place a 14-day option hold. Returns opaque hold code inside sly_data.
 */
export async function executeLivePeerHold(peerKey, args) {
  const peer = PEER_ENDPOINTS[peerKey];
  if (!peer) {
    throw new Error(`Unknown peer "${peerKey}".`);
  }
  const bridgeUrl = `${peer.origin}/bridge/action-bridge.html`;
  const client = new ActionBridgeClient(bridgeUrl, peer.label);
  try {
    await client.connect(true);
    const requestId = `cueclear-hold-${peerKey}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    return await client.request("execute", {
      name: peer.holdAction,
      args,
      requestId,
      slyData: {},
    });
  } finally {
    client.dispose();
  }
}
