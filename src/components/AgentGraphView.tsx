"use client";

import { CheckCircle2, Lock, AlertTriangle } from "lucide-react";
import type { TraceEvent } from "@/types/wwaw";

interface AgentGraphViewProps {
  traces: TraceEvent[];
}

export function AgentGraphView({ traces }: AgentGraphViewProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900">Activity Log</h3>
        <span className="text-[11px] font-medium text-slate-400">
          {traces.length} event{traces.length === 1 ? "" : "s"}
        </span>
      </div>

      {traces.length === 0 ? (
        <div className="rounded-xl bg-slate-50 px-3 py-6 text-center text-xs text-slate-400">
          Events will appear here as agents collaborate.
        </div>
      ) : (
        <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
          {traces.map((t) => {
            const isBlocked = t.status === "blocked";
            const isWarn = t.status === "warn";

            return (
              <div
                key={t.id}
                className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-[11px]"
              >
                {isBlocked ? (
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                ) : isWarn ? (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-slate-700">{t.summary}</div>
                  {t.blockedFields && t.blockedFields.length > 0 && (
                    <div className="mt-0.5 font-mono text-[10px] text-rose-600">
                      blocked: {t.blockedFields.join(", ")}
                    </div>
                  )}
                </div>
                {typeof t.latencyMs === "number" && (
                  <span className="shrink-0 font-mono text-[10px] text-slate-400">
                    {t.latencyMs}ms
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
