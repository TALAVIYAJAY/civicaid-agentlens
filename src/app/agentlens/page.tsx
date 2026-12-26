"use client";

import { useState } from "react";
import {
  Radar,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  ShieldCheck,
  Search,
} from "lucide-react";
import {
  validateAgentManifest,
  auditPayloadBoundary,
  type ManifestValidationReport,
} from "@wwaw/agent-lens";
import { Navbar } from "@/components/Navbar";

const PRESETS = [
  { label: "CivicAid Hub", url: "/agent-manifest.json" },
  { label: "Housing Peer", url: "/peers/housing/agent-manifest.json" },
  { label: "Legal Peer", url: "/peers/legal/agent-manifest.json" },
  { label: "Relief Peer", url: "/peers/relief/agent-manifest.json" },
];

export default function AgentLensPage() {
  const [urlInput, setUrlInput] = useState("/agent-manifest.json");
  const [rawJson, setRawJson] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ManifestValidationReport | null>(null);

  // Interactive PII boundary tester
  const [testPayload, setTestPayload] = useState(
    JSON.stringify(
      {
        city_area: "Bengaluru South",
        household_size: "3",
        email: "user@example.com",
        phone: "+91 9876543210",
        ssn: "XXXX-XXXX-1234",
      },
      null,
      2
    )
  );
  const [approvedList, setApprovedList] = useState("city_area, household_size");
  const [boundaryResult, setBoundaryResult] = useState<ReturnType<
    typeof auditPayloadBoundary
  > | null>(null);

  const inspectUrl = async (target: string) => {
    setLoading(true);
    setError(null);
    setUrlInput(target);
    try {
      const normalized = target.trim().endsWith(".json")
        ? target.trim()
        : `${target.trim().replace(/\/$/, "")}/agent-manifest.json`;

      const res = await fetch(normalized, { method: "GET", mode: "cors" });
      if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${normalized}`);

      const json = await res.json();
      const corsHeader = res.headers.get("access-control-allow-origin") || (normalized.startsWith("/") ? "*" : null);

      setRawJson(JSON.stringify(json, null, 2));
      setReport(validateAgentManifest(json, { corsHeader, sourceUrl: normalized }));
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} (Hint: external sites must send Access-Control-Allow-Origin: * to be inspected in-browser.)`
          : "Failed to fetch manifest."
      );
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  const inspectRaw = () => {
    setError(null);
    try {
      const parsed = JSON.parse(rawJson);
      setReport(validateAgentManifest(parsed, { corsHeader: "*" }));
    } catch (err) {
      setError(err instanceof Error ? `Invalid JSON: ${err.message}` : "Invalid JSON");
    }
  };

  const runBoundaryTest = () => {
    try {
      const parsed = JSON.parse(testPayload) as Record<string, string>;
      const approved = approvedList
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      setBoundaryResult(
        auditPayloadBoundary(parsed, approved, ["ssn", "bank_account", "exact_street_address"])
      );
    } catch {
      setBoundaryResult(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl">
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">
                <Radar className="h-3.5 w-3.5" />
                Reusable Open-Source Tool · @wwaw/agent-lens (MIT)
              </div>
              <h1 className="text-2xl font-extrabold text-slate-900">
                AgentLens Manifest &amp; Privacy Inspector
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                Paste <strong>any</strong> Open Agentic Web site URL (or raw JSON) to
                audit its <code className="rounded bg-slate-100 px-1">agent-manifest.json</code>,
                CORS readiness, and <code className="rounded bg-slate-100 px-1">peer_policy</code>{" "}
                right in your browser.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.url}
                onClick={() => inspectUrl(p.url)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
              >
                Inspect {p.label}
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com or /agent-manifest.json"
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
            <button
              onClick={() => inspectUrl(urlInput)}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Validate URL
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Report Panel */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Validation Scorecard
                </h2>
                {report && (
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-extrabold text-teal-800 border border-teal-200">
                      {report.score}/100 · Grade {report.grade}
                    </span>
                  </div>
                )}
              </div>

              {!report ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500">
                  Click one of the presets above or enter a URL to run a live WWAW spec audit.
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="mb-3 text-xs font-medium text-slate-600">{report.summary}</p>
                  {report.checks.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                    >
                      {c.status === "pass" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      ) : c.status === "warn" ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                      )}
                      <div>
                        <div className="text-xs font-bold text-slate-900">{c.label}</div>
                        <div className="mt-0.5 text-[11px] text-slate-600">{c.message}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Raw JSON editor */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Manifest JSON (Editable)
                </h2>
                <button
                  onClick={inspectRaw}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Re-validate JSON
                </button>
              </div>
              <textarea
                rows={12}
                value={rawJson}
                onChange={(e) => setRawJson(e.target.value)}
                placeholder="Fetched or pasted agent-manifest.json appears here..."
                className="w-full rounded-xl border border-slate-300 bg-slate-950 p-3.5 font-mono text-[11px] text-emerald-300 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          {/* PII Boundary Tester */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-3 flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-teal-700" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    PII Boundary Guard Tester
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Test <code className="rounded bg-slate-100 px-1">auditPayloadBoundary()</code> live
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Candidate Outbound Payload (JSON)
                  </label>
                  <textarea
                    rows={7}
                    value={testPayload}
                    onChange={(e) => setTestPayload(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-950 p-3 font-mono text-[11px] text-sky-200"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Visitor-Approved Keys (comma separated)
                  </label>
                  <input
                    value={approvedList}
                    onChange={(e) => setApprovedList(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                  />
                </div>
                <button
                  onClick={runBoundaryTest}
                  className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
                >
                  Run Boundary Guard Audit
                </button>

                {boundaryResult && (
                  <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                    <div className="font-bold text-emerald-800">
                      Shared ({Object.keys(boundaryResult.shared).length}):{" "}
                      <span className="font-mono font-normal">
                        {Object.keys(boundaryResult.shared).join(", ") || "none"}
                      </span>
                    </div>
                    <div className="font-bold text-rose-800">
                      Blocked ({boundaryResult.blocked.length}):{" "}
                      <span className="font-mono font-normal">
                        {boundaryResult.blocked
                          .map((b) => `${b.key} (${b.reason})`)
                          .join(", ") || "none"}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
