"use client";

import { useState, useEffect } from "react";
import { ShieldAlert, ShieldCheck, Lock, X } from "lucide-react";
import { detectPiiField } from "@wwaw/agent-lens";
import type { CitizenCaseData, DiscoveredPeer } from "@/types/wwaw";

interface ConsentGateModalProps {
  open: boolean;
  peers: DiscoveredPeer[];
  caseData: CitizenCaseData;
  onCancel: () => void;
  onConfirm: (approvedKeys: string[]) => void;
}

const FIELD_LABELS: Record<string, string> = {
  city_area: "City / Neighborhood",
  household_size: "Household Size",
  urgency_level: "Urgency Level",
  rent_status: "Rent Status",
  notice_type: "Notice Type",
  dietary_needs: "Dietary Needs",
  email: "Email Address",
  phone: "Phone Number",
  exact_street_address: "Exact Street Address",
  ssn: "Government ID / SSN",
};

const DEFAULT_SAFE_FIELDS = new Set([
  "city_area",
  "household_size",
  "urgency_level",
  "rent_status",
  "notice_type",
  "dietary_needs",
]);

export function ConsentGateModal({
  open,
  peers,
  caseData,
  onCancel,
  onConfirm,
}: ConsentGateModalProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const candidateEntries = Object.entries(caseData).filter(
    ([key, val]) => key !== "situation" && String(val ?? "").trim().length > 0
  );

  const policyRejected = new Set(
    peers.flatMap((p) => p.manifest?.peer_policy?.rejected_fields ?? [])
  );

  useEffect(() => {
    if (!open) return;
    const initial = new Set<string>();
    for (const [key] of candidateEntries) {
      if (DEFAULT_SAFE_FIELDS.has(key) && !policyRejected.has(key)) {
        initial.add(key);
      }
    }
    setSelected(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const toggle = (key: string) => {
    if (policyRejected.has(key)) return;
    const next = new Set(selected);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setSelected(next);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <ShieldAlert className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Cross-Site Consent Gate
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                CivicAid wants to consult{" "}
                <strong>{peers.map((p) => p.label).join(", ")}</strong>. Choose the
                exact fields allowed to leave this site. Unchecked fields are redacted by
                AgentLens before dispatch.
              </p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[58vh] space-y-2 overflow-y-auto px-6 py-5">
          {candidateEntries.map(([key, value]) => {
            const val = String(value);
            const piiType = detectPiiField(key, val);
            const blockedByPolicy = policyRejected.has(key);
            const isChecked = selected.has(key) && !blockedByPolicy;

            return (
              <label
                key={key}
                className={`flex items-center justify-between gap-4 rounded-xl border p-3 transition ${
                  blockedByPolicy
                    ? "cursor-not-allowed border-rose-200 bg-rose-50/70"
                    : isChecked
                    ? "cursor-pointer border-teal-300 bg-teal-50/50"
                    : "cursor-pointer border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    disabled={blockedByPolicy}
                    onChange={() => toggle(key)}
                    className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-900">
                      {FIELD_LABELS[key] || key}
                      {blockedByPolicy ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                          <Lock className="h-2.5 w-2.5" />
                          Hard-blocked by peer_policy
                        </span>
                      ) : piiType ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          Sensitive PII ({piiType}) — Redacted by default
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          Low-risk scope
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-600">
                      {val}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                  {blockedByPolicy ? "Blocked" : isChecked ? "Share" : "Redact"}
                </span>
              </label>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 rounded-b-2xl">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            <span>
              <strong>{selected.size}</strong> field(s) approved ·{" "}
              <strong>{candidateEntries.length - selected.size}</strong> will be blocked
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onCancel}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              onClick={() => onConfirm(Array.from(selected))}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Approve &amp; Consult Peer Agents
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
