"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  ShieldCheck,
  Search,
  Copy,
  Download,
} from "lucide-react";
import {
  validateAgentManifest,
  auditPayloadBoundary,
  type ManifestValidationReport,
} from "@wwaw/agent-lens";
import { Navbar } from "@/components/Navbar";

const PRESETS = [
  { label: "CivicAid Hub", url: "/agent-manifest.json" },
  { label: "Housing", url: "/peers/housing/agent-manifest.json" },
  { label: "Legal Aid", url: "/peers/legal/agent-manifest.json" },
  { label: "Food Relief", url: "/peers/relief/agent-manifest.json" },
];

type StudioTab = "validate" | "build" | "badge";

function downloadText(filename: string, text: string, mime = "application/json") {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const SAMPLE_FIELDS = [
  { key: "city_area", label: "City / Area", value: "Bengaluru South", safe: true },
  { key: "household_size", label: "Household Size", value: "3", safe: true },
  { key: "email", label: "Email", value: "user@example.com", safe: false },
  { key: "phone", label: "Phone", value: "+91 9876543210", safe: false },
  { key: "ssn", label: "SSN / Govt ID", value: "XXXX-XXXX-1234", safe: false },
];

export default function AgentLensPage() {
  const [tab, setTab] = useState<StudioTab>("validate");

  // Validate state
  const [urlInput, setUrlInput] = useState("/agent-manifest.json");
  const [rawJson, setRawJson] = useState("");
  const [showRawJson, setShowRawJson] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ManifestValidationReport | null>(null);

  // Simple checkbox PII tester
  const [approvedKeys, setApprovedKeys] = useState<string[]>([
    "city_area",
    "household_size",
  ]);

  const boundaryResult = useMemo(() => {
    const payload: Record<string, string> = {};
    for (const f of SAMPLE_FIELDS) payload[f.key] = f.value;
    return auditPayloadBoundary(payload, approvedKeys, ["ssn"]);
  }, [approvedKeys]);

  // Manifest Builder state
  const [siteName, setSiteName] = useState("My Agentic Site");
  const [desc, setDesc] = useState(
    "A browser-native open agentic website with consent-gated peer links."
  );
  const [networkId, setNetworkId] = useState("assistant_network");
  const [frontAgent, setFrontAgent] = useState("site_coordinator");
  const [policyMode, setPolicyMode] = useState<
    "consent-required" | "closed" | "open"
  >("consent-required");
  const [rejectedFields, setRejectedFields] = useState(
    "ssn, bank_account, exact_street_address"
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const generatedManifest = useMemo(() => {
    const manifest = {
      spec_version: "0.1.0-mvp",
      site_name: siteName,
      description: desc,
      homepage: "/",
      license: "MIT",
      runtime: "/runtime.js",
      links_file: "/links.json",
      networks: [
        {
          id: networkId,
          name: `${siteName} Network`,
          front_agent: frontAgent,
          definition_url: `/networks/${networkId}.json`,
          capabilities: ["task_coordination", "consent_gated_delegation"],
          requires_user_consent: policyMode === "consent-required",
        },
      ],
      peer_policy: {
        mode: policyMode,
        allowed_peers: [],
        require_explicit_field_consent: policyMode === "consent-required",
        rejected_fields: rejectedFields
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      },
      inference: {
        mode: "byok",
        supported_providers: ["gemini", "otari", "openai"],
        user_controls_keys: true,
        stores_server_data: false,
      },
    };
    return JSON.stringify(manifest, null, 2);
  }, [siteName, desc, networkId, frontAgent, policyMode, rejectedFields]);

  const builderReport = useMemo(
    () => validateAgentManifest(JSON.parse(generatedManifest), { corsHeader: "*" }),
    [generatedManifest]
  );

  // Badge SVG
  const badgeScore = report?.score ?? builderReport.score;
  const badgeGrade = report?.grade ?? builderReport.grade;
  const badgeColor =
    badgeScore >= 90 ? "#059669" : badgeScore >= 75 ? "#d97706" : "#e11d48";
  const badgeSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="214" height="24" role="img" aria-label="WWAW: Grade ${badgeGrade} ${badgeScore}/100"><rect width="84" height="24" rx="4" fill="#0f172a"/><rect x="80" width="134" height="24" rx="4" fill="${badgeColor}"/><text x="41" y="16" fill="#fff" font-family="system-ui,sans-serif" font-size="11" font-weight="700" text-anchor="middle">WWAW</text><text x="147" y="16" fill="#fff" font-family="system-ui,sans-serif" font-size="11" font-weight="700" text-anchor="middle">Grade ${badgeGrade} · ${badgeScore}/100</text></svg>`;

  const copyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const inspectUrl = useCallback(async (target: string) => {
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
      const corsHeader =
        res.headers.get("access-control-allow-origin") ||
        (normalized.startsWith("/") ? "*" : null);

      setRawJson(JSON.stringify(json, null, 2));
      setReport(validateAgentManifest(json, { corsHeader, sourceUrl: normalized }));
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} — make sure the target site enables CORS.`
          : "Failed to fetch manifest."
      );
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    inspectUrl(params.get("url") || "/agent-manifest.json");
  }, [inspectUrl]);

  const toggleField = (key: string) => {
    setApprovedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {/* Clean header + 3 simple tabs */}
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              AgentLens
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Validate any site manifest, test privacy blocking, or generate your own.
            </p>
          </div>

          <div className="flex rounded-xl border border-slate-200 bg-white p-1">
            {(
              [
                ["validate", "Validate"],
                ["build", "Build Manifest"],
                ["badge", "Badge"],
              ] as Array<[StudioTab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                  tab === id
                    ? "bg-teal-700 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: VALIDATE */}
        {tab === "validate" && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && inspectUrl(urlInput)}
                  placeholder="https://example.com or /agent-manifest.json"
                  className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => inspectUrl(urlInput)}
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Search className="h-3.5 w-3.5" />
                  )}
                  Check Site
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={p.url}
                    type="button"
                    onClick={() => inspectUrl(p.url)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                      urlInput === p.url
                        ? "border-teal-600 bg-teal-50 text-teal-800"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {error && (
                <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {error}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Scorecard */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">Spec Scorecard</h2>
                  {report && (
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800 border border-emerald-200">
                      {report.score}/100 · Grade {report.grade}
                    </span>
                  )}
                </div>

                {!report ? (
                  <div className="py-10 text-center text-xs text-slate-500">
                    {loading ? "Checking manifest..." : "Enter a URL above to inspect."}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {report.checks.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-2.5">
                          {c.status === "pass" ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                          ) : c.status === "warn" ? (
                            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                          ) : (
                            <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                          )}
                          <div>
                            <div className="text-xs font-semibold text-slate-900">
                              {c.label}
                            </div>
                            <div className="text-[11px] text-slate-500">{c.message}</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowRawJson((s) => !s)}
                  className="mt-4 text-xs font-semibold text-teal-700 hover:underline"
                >
                  {showRawJson ? "Hide raw JSON" : "View raw JSON"}
                </button>
                {showRawJson && (
                  <pre className="mt-2 max-h-60 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
                    {rawJson}
                  </pre>
                )}
              </div>

              {/* Simple interactive PII Guard */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
                <div className="mb-3 flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-teal-700" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Live Privacy Guard Test
                  </h2>
                </div>
                <p className="mb-3 text-xs text-slate-500">
                  Toggle fields below — SSN is always blocked by policy.
                </p>

                <div className="space-y-2">
                  {SAMPLE_FIELDS.map((f) => {
                    const checked = approvedKeys.includes(f.key);
                    const hardBlocked = f.key === "ssn";
                    return (
                      <label
                        key={f.key}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                          hardBlocked
                            ? "border-rose-200 bg-rose-50/70 cursor-not-allowed"
                            : checked
                            ? "border-teal-200 bg-teal-50/60 cursor-pointer"
                            : "border-slate-200 bg-white cursor-pointer"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked && !hardBlocked}
                            disabled={hardBlocked}
                            onChange={() => toggleField(f.key)}
                            className="h-3.5 w-3.5 rounded text-teal-700"
                          />
                          <div>
                            <div className="font-semibold text-slate-900">{f.label}</div>
                            <div className="font-mono text-[10px] text-slate-500">
                              {f.value}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-bold uppercase ${
                            hardBlocked
                              ? "text-rose-700"
                              : checked
                              ? "text-emerald-700"
                              : "text-amber-700"
                          }`}
                        >
                          {hardBlocked ? "Blocked" : checked ? "Shared" : "Redacted"}
                        </span>
                      </label>
                    );
                  })}
                </div>

                <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs border border-slate-100">
                  <div className="font-semibold text-emerald-700">
                    Shared: {Object.keys(boundaryResult.shared).join(", ") || "none"}
                  </div>
                  <div className="mt-1 font-semibold text-rose-700">
                    Blocked:{" "}
                    {boundaryResult.blocked.map((b) => b.key).join(", ") || "none"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: BUILD MANIFEST */}
        {tab === "build" && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Manifest Settings</h2>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 border border-emerald-200">
                  {builderReport.score}/100 ({builderReport.grade})
                </span>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Site Name
                </label>
                <input
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Network ID
                  </label>
                  <input
                    value={networkId}
                    onChange={(e) => setNetworkId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Front Agent
                  </label>
                  <input
                    value={frontAgent}
                    onChange={(e) => setFrontAgent(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Peer Policy
                </label>
                <select
                  value={policyMode}
                  onChange={(e) =>
                    setPolicyMode(
                      e.target.value as "consent-required" | "closed" | "open"
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
                >
                  <option value="consent-required">consent-required</option>
                  <option value="closed">closed</option>
                  <option value="open">open</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Blocked Fields
                </label>
                <input
                  value={rejectedFields}
                  onChange={(e) => setRejectedFields(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-slate-800">
                  agent-manifest.json
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => copyText("manifest", generatedManifest)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedKey === "manifest" ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadText("agent-manifest.json", generatedManifest)
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                </div>
              </div>
              <pre className="max-h-[420px] overflow-auto rounded-xl bg-slate-950 p-4 font-mono text-[11px] text-emerald-300">
                {generatedManifest}
              </pre>
            </div>
          </div>
        )}

        {/* TAB 3: BADGE */}
        {tab === "badge" && (
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              Embeddable Compliance Badge
            </h2>
            <p className="max-w-md text-xs text-slate-500">
              Reflects your current validated score ({badgeScore}/100, Grade{" "}
              {badgeGrade}).
            </p>
            <div dangerouslySetInnerHTML={{ __html: badgeSvg }} className="my-2" />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => copyText("svg", badgeSvg)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedKey === "svg" ? "Copied" : "Copy SVG"}
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadText("wwaw-badge.svg", badgeSvg, "image/svg+xml")
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                <Download className="h-3.5 w-3.5" />
                Download SVG
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
