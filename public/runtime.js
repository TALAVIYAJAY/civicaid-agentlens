/**
 * CivicAid Open Agentic Web Browser Runtime (WWAW MVP Spec v0.1.0-mvp)
 * Pure ES module — runs directly in any modern web browser with zero server runtime.
 *
 * Publicly accessible at /runtime.js with CORS enabled so peer sites & judges
 * can inspect, load, and execute the CivicAid agent network client-side.
 */

export const RUNTIME_VERSION = "1.0.0";
export const SPEC_VERSION = "0.1.0-mvp";

const SENSITIVE_FIELD_PATTERNS = [
  /email/i,
  /phone/i,
  /mobile/i,
  /ssn/i,
  /aadhaar/i,
  /pan/i,
  /address/i,
  /bank/i,
  /account/i,
  /full_?name/i,
  /password/i,
  /income/i,
];

/**
 * Fetch and parse a conforming agent-manifest.json from a URL or base origin.
 */
export async function fetchManifest(url) {
  const normalized = url.endsWith(".json")
    ? url
    : `${url.replace(/\/$/, "")}/agent-manifest.json`;

  const startedAt = performance.now();
  const res = await fetch(normalized, { method: "GET", mode: "cors" });
  const latencyMs = Math.round(performance.now() - startedAt);

  if (!res.ok) {
    throw new Error(`Failed to fetch manifest (${res.status}) from ${normalized}`);
  }

  const manifest = await res.json();
  return {
    url: normalized,
    manifest,
    latencyMs,
    corsHeader: res.headers.get("access-control-allow-origin") || "same-origin",
  };
}

/**
 * Fetch links.json referenced by a hub manifest.
 */
export async function fetchLinks(linksUrl = "/links.json") {
  const res = await fetch(linksUrl, { method: "GET", mode: "cors" });
  if (!res.ok) {
    throw new Error(`Failed to fetch links file (${res.status}) from ${linksUrl}`);
  }
  return res.json();
}

/**
 * Enforce peer_policy and strip any unconsented or rejected fields before crossing a site boundary.
 */
export function filterPayloadByConsent(payload, approvedKeys, peerManifest) {
  const approvedSet = new Set(approvedKeys || []);
  const rejectedFields = new Set(peerManifest?.peer_policy?.rejected_fields || []);

  const shared = {};
  const blocked = [];

  for (const [key, value] of Object.entries(payload || {})) {
    if (rejectedFields.has(key)) {
      blocked.push({ key, reason: "blocked_by_peer_policy" });
      continue;
    }
    if (!approvedSet.has(key)) {
      const isSensitive = SENSITIVE_FIELD_PATTERNS.some((re) => re.test(key));
      blocked.push({
        key,
        reason: isSensitive ? "unconsented_pii" : "not_selected_by_user",
      });
      continue;
    }
    shared[key] = value;
  }

  return { shared, blocked };
}

/**
 * Discover all peer networks linked from the CivicAid hub manifest.
 */
export async function discoverPeers(hubManifestUrl = "/agent-manifest.json") {
  const hub = await fetchManifest(hubManifestUrl);
  const linksUrl = hub.manifest.links_file || "/links.json";
  const linksData = await fetchLinks(linksUrl);

  const entries = Object.entries(linksData.links || {});
  const peers = await Promise.all(
    entries.map(async ([linkId, meta]) => {
      try {
        const result = await fetchManifest(meta.manifest_url);
        return {
          linkId,
          ...meta,
          ok: true,
          latencyMs: result.latencyMs,
          corsHeader: result.corsHeader,
          manifest: result.manifest,
        };
      } catch (err) {
        return {
          linkId,
          ...meta,
          ok: false,
          error: err instanceof Error ? err.message : "Peer unreachable",
        };
      }
    })
  );

  return { hub, peers };
}

/**
 * Attach runtime metadata to window for DevTools inspection & interoperability demos.
 */
if (typeof window !== "undefined") {
  window.__WWAW_RUNTIME__ = {
    version: RUNTIME_VERSION,
    specVersion: SPEC_VERSION,
    fetchManifest,
    fetchLinks,
    discoverPeers,
    filterPayloadByConsent,
  };
}
