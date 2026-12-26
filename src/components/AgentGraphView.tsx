"use client";

import { ArrowRight, CheckCircle2, Lock, Radar, AlertTriangle } from "lucide-react";
import type { TraceEvent } from "@/types/wwaw";

interface AgentGraphViewProps {
  traces: TraceEvent[];
}

export function AgentGraphView({ traces }: AgentGraphViewProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <Radar className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              AgentLens Live Trace
            </h3>
            <p className="text-[11px] text-slate-500">
              Real-time cross-site manifest fetches, consent gates &amp; PII blocks
            </p>
          </div>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
          {traces.length} event{traces.length === 1 ? "" : "s"}
        </span>
      </div>

      {traces.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">
          No cross-site agent events yet. Click{" "}
          <strong className="text-slate-700">Find Support &amp; Consult Peers</strong> to
          watch AgentLens inspect every handoff live.
        </div>
      ) : (
        <div className="max-h-[460px] space-y-2.5 overflow-y-auto pr-1">
          {traces.map((t) => {
            const isBlocked = t.status === "blocked";
            const isWarn = t.status === "warn";

            return (
              <div
                key={t.id}
                className={`rounded-xl border p-3 text-xs ${
                  isBlocked
                    ? "border-rose-200 bg-rose-50/70"
                    : isWarn
                    ? "border-amber-200 bg-amber-50/70"
                    : "border-slate-200 bg-slate-50/70"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                    {isBlocked ? (
                      <Lock className="h-3.5 w-3.5 text-rose-700" />
                    ) : isWarn ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                    )}
                    <span className="font-mono text-[11px]">{t.source}</span>
                    <ArrowRight className="h-3 w-3 text-slate-400" />
                    <span className="font-mono text-[11px] text-teal-800">
                      {t.target}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-500">
                    {typeof t.latencyMs === "number" && (
                      <span className="rounded bg-white px-1.5 py-0.5 border border-slate-200">
                        {t.latencyMs}ms
                      </span>
                    )}
                    <span>{t.timestamp}</span>
                  </div>
                </div>

                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-700">
                  {t.summary}
                </p>

                {t.sharedFields && t.sharedFields.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {t.sharedFields.map((f) => (
                      <span
                        key={f}
                        className="rounded-md bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800"
                      >
                        shared:{f}
                      </span>
                    ))}
                  </div>
                )}

                {t.blockedFields && t.blockedFields.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {t.blockedFields.map((f) => (
                      <span
                        key={f}
                        className="rounded-md bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-800"
                      >
                        blocked:{f}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
