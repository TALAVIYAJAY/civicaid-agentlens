import type { AgentManifest, DiscoveredPeer, PeerId } from "@/types/wwaw";

export interface RuntimeDiscoveryResult {
  hub: {
    url: string;
    manifest: AgentManifest;
    latencyMs: number;
    corsHeader: string;
  };
  peers: DiscoveredPeer[];
}

export async function discoverCivicAidNetwork(): Promise<RuntimeDiscoveryResult> {
  const startedHub = performance.now();
  const hubRes = await fetch("/agent-manifest.json", { cache: "no-store" });
  const hubLatency = Math.round(performance.now() - startedHub);
  if (!hubRes.ok) throw new Error(`Hub manifest fetch failed (${hubRes.status})`);

  const hubManifest = (await hubRes.json()) as AgentManifest;
  const linksUrl = hubManifest.links_file || "/links.json";
  const linksRes = await fetch(linksUrl, { cache: "no-store" });
  if (!linksRes.ok) throw new Error(`Links file fetch failed (${linksRes.status})`);
  const linksJson = (await linksRes.json()) as {
    links: Record<
      PeerId,
      {
        label: string;
        manifest_url: string;
        network_id: string;
        trust_tier: string;
        requested_scopes: string[];
        description: string;
      }
    >;
  };

  const peers = await Promise.all(
    (Object.entries(linksJson.links) as Array<[PeerId, (typeof linksJson.links)[PeerId]]>).map(
      async ([linkId, meta]) => {
        const t0 = performance.now();
        try {
          const res = await fetch(meta.manifest_url, { cache: "no-store" });
          const latencyMs = Math.round(performance.now() - t0);
          if (!res.ok) {
            return {
              linkId,
              ...meta,
              ok: false,
              latencyMs,
              error: `HTTP ${res.status}`,
            };
          }
          const manifest = (await res.json()) as AgentManifest;
          return {
            linkId,
            ...meta,
            ok: true,
            latencyMs,
            corsHeader: res.headers.get("access-control-allow-origin") || "*",
            manifest,
          };
        } catch (err) {
          return {
            linkId,
            ...meta,
            ok: false,
            error: err instanceof Error ? err.message : "Network error",
          };
        }
      }
    )
  );

  return {
    hub: {
      url: "/agent-manifest.json",
      manifest: hubManifest,
      latencyMs: hubLatency,
      corsHeader: hubRes.headers.get("access-control-allow-origin") || "*",
    },
    peers,
  };
}
