"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Network, ExternalLink, ShieldCheck, Lock } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { discoverCivicAidNetwork } from "@/lib/runtimeClient";
import type { DiscoveredPeer } from "@/types/wwaw";

export default function PeersPage() {
  const [peers, setPeers] = useState<DiscoveredPeer[]>([]);

  useEffect(() => {
    discoverCivicAidNetwork()
      .then((res) => setPeers(res.peers))
      .catch(() => setPeers([]));
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-8">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800 border border-teal-200">
            <Network className="h-3.5 w-3.5" />
            Federated Peer Sites
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Independent CivicAid Peer Agent Networks
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Each peer publishes its own conforming <code className="rounded bg-slate-100 px-1">agent-manifest.json</code>,{" "}
            <code className="rounded bg-slate-100 px-1">network.json</code>, and{" "}
            <code className="rounded bg-slate-100 px-1">peer_policy</code> with wildcard CORS enabled.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {peers.map((peer) => (
            <div
              key={peer.linkId}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200">
                    {peer.ok ? `LIVE · ${peer.latencyMs}ms` : "OFFLINE"}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {peer.manifest?.peer_policy?.mode || "consent-required"}
                  </span>
                </div>

                <h2 className="mt-3 text-base font-bold text-slate-900">
                  {peer.manifest?.site_name || peer.label}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {peer.manifest?.description || peer.description}
                </p>

                <div className="mt-4 space-y-3 text-xs">
                  <div>
                    <div className="mb-1 flex items-center gap-1 font-semibold text-slate-700">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      Accepted Scopes
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(peer.manifest?.peer_policy?.accepted_scopes ?? peer.requested_scopes).map(
                        (s) => (
                          <span
                            key={s}
                            className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800 border border-emerald-200"
                          >
                            {s}
                          </span>
                        )
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center gap-1 font-semibold text-slate-700">
                      <Lock className="h-3.5 w-3.5 text-rose-600" />
                      Hard-Blocked Fields
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(peer.manifest?.peer_policy?.rejected_fields ?? []).map((f) => (
                        <span
                          key={f}
                          className="rounded-md bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-800 border border-rose-200"
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-2 border-t border-slate-100 pt-4">
                <a
                  href={peer.manifest_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Manifest <ExternalLink className="h-3 w-3" />
                </a>
                <Link
                  href={`/agentlens?url=${encodeURIComponent(peer.manifest_url)}`}
                  className="inline-flex flex-1 items-center justify-center rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Inspect
                </Link>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
