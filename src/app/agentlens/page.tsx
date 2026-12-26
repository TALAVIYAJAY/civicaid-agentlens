"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import {
  Radar,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  ShieldCheck,
  Search,
  Wrench,
  Award,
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
  { label: "Housing Peer", url: "/peers/housing/agent-manifest.json" },
  { label: "Legal Peer", url: "/peers/legal/agent-manifest.json" },
  { label: "Relief Peer", url: "/peers/relief/agent-manifest.json" },
];

type StudioTab = "inspector" | "builder" | "badge";

function downloadText(filename: string, text: string, mime = "application/json") {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AgentLensPage() {
  const [tab, setTab] = useState<StudioTab>("inspector");

  // Tab 1: Inspector
  const [urlInput, setUrlInput] = useState("/agent-manifest.json");
  const [rawJson, setRawJson] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ManifestValidationReport | null>(null);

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
  const [boundaryError, setBoundaryError] = useState<string | null>(null);
  const [boundaryResult, setBoundaryResult] = useState<ReturnType<
    typeof auditPayloadBoundary
  > | null>(null);

  // Tab 2: Manifest Builder
  const [builderSiteName, setBuilderSiteName] = useState("My Open Agentic Site");
  const [builderDesc, setBuilderDesc] = useState(
    "A browser-native open agentic website conforming to the WWAW MVP specification."
  );
  const [builderNetworkId, setBuilderNetworkId] = useState("assistant_network");
  const [builderFrontAgent, setBuilderFrontAgent] = useState("site_coordinator");
  const [builderPolicyMode, setBuilderPolicyMode] = useState<
    "consent-required" | "closed" | "open"
  >("consent-required");
  const [builderAllowedPeers, setBuilderAllowedPeers] = useState(
    "https://partner.example/agent-manifest.json"
  );
  const [builderRejectedFields, setBuilderRejectedFields] = useState(
    "ssn, bank_account, exact_street_address"
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const generatedManifest = useMemo(() => {
    const manifest = {
      spec_version: "0.1.0-mvp",
      site_name: builderSiteName,
      description: builderDesc,
      homepage: "/",
      license: "MIT",
      runtime: "/runtime.js",
      links_file: "/links.json",
      networks: [
        {
          id: builderNetworkId,
          name: `${builderSiteName} Network`,
          front_agent: builderFrontAgent,
          definition_url: `/networks/${builderNetworkId}.json`,
          capabilities: ["task_coordination", "consent_gated_delegation"],
          requires_user_consent: builderPolicyMode === "consent-required",
        },
      ],
      peer_policy: {
        mode: builderPolicyMode,
        allowed_peers: builderAllowedPeers
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        require_explicit_field_consent: builderPolicyMode === "consent-required",
        rejected_fields: builderRejectedFields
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
  }, [
    builderSiteName,
    builderDesc,
    builderNetworkId,
    builderFrontAgent,
    builderPolicyMode,
    builderAllowedPeers,
    builderRejectedFields,
  ]);

  const builderReport = useMemo(
    () => validateAgentManifest(JSON.parse(generatedManifest), { corsHeader: "*" }),
    [generatedManifest]
  );

  // Tab 3: Badge Generator
  const badgeScore = report?.score ?? builderReport.score;
  const badgeGrade = report?.grade ?? builderReport.grade;
  const badgeColor =
    badgeScore >= 90 ? "#059669" : badgeScore >= 75 ? "#d97706" : "#e11d48";
  const badgeSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="214" height="24" role="img" aria-label="WWAW MVP: Grade ${badgeGrade} ${badgeScore}/100"><rect width="98" height="24" rx="4" fill="#0f172a"/><rect x="94" width="120" height="24" rx="4" fill="${badgeColor}"/><text x="48" y="16" fill="#fff" font-family="system-ui,sans-serif" font-size="11" font-weight="700" text-anchor="middle">WWAW MVP</text><text x="155" y="16" fill="#fff" font-family="system-ui,sans-serif" font-size="11" font-weight="700" text-anchor="middle">Grade ${badgeGrade} · ${badgeScore}/100</text></svg>`;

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
          ? `${err.message} (Hint: external sites must send Access-Control-Allow-Origin: * to be inspected in-browser.)`
          : "Failed to fetch manifest."
      );
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const inspectRaw = () => {
    setError(null);
    try {
      const parsed = JSON.parse(rawJson);
      setReport(validateAgentManifest(parsed, { corsHeader: "*" }));
    } catch (err) {
      setError(err instanceof Error ? `Invalid JSON: ${err.message}` : "Invalid JSON");
    }
  };

  const runBoundaryTest = useCallback(() => {
    try {
      setBoundaryError(null);
      const parsed = JSON.parse(testPayload) as Record<string, string>;
      const approved = approvedList
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      setBoundaryResult(
        auditPayloadBoundary(parsed, approved, [
          "ssn",
          "bank_account",
          "exact_street_address",
        ])
      );
    } catch (err) {
      setBoundaryError(
        err instanceof Error ? `Invalid payload JSON: ${err.message}` : "Invalid payload JSON"
      );
      setBoundaryResult(null);
    }
  }, [testPayload, approvedList]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialUrl = params.get("url") || "/agent-manifest.json";
    inspectUrl(initialUrl);
    runBoundaryTest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">
            <Radar className="h-3.5 w-3.5" />
            Reusable Open-Source Developer Studio · @wwaw/agent-lens (MIT)
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            AgentLens Studio
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Validate any WWAW site, build a Grade-A{" "}
            <code className="rounded bg-slate-100 px-1">agent-manifest.json</code>, and
            generate a compliance badge for your GitHub README.
          </p>

          {/* Studio Tabs */}
          <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => {
                setTab("inspector");
                inspectUrl(urlInput);
                runBoundaryTest();
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                tab === "inspector"
                  ? "bg-teal-700 text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Radar className="h-3.5 w-3.5" />
              Inspector &amp; PII Guard
            </button>
            <button
              onClick={() => setTab("builder")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                tab === "builder"
                  ? "bg-teal-700 text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Wrench className="h-3.5 w-3.5" />
              Manifest Builder
            </button>
            <button
              onClick={() => setTab("badge")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                tab === "badge"
                  ? "bg-teal-700 text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Award className="h-3.5 w-3.5" />
              README Badge Generator
            </button>
          </div>
        </div>

        {/* TAB 1: INSPECTOR */}
        {tab === "inspector" && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap gap-2">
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
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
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
              <div className="space-y-6 lg:col-span-7">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-base font-bold text-slate-900">
                      Validation Scorecard
                    </h2>
                    {report && (
                      <span className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-extrabold text-teal-800">
                        {report.score}/100 · Grade {report.grade}
                      </span>
                    )}
                  </div>

                  {!report ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500">
                      Click a preset above or enter a URL to run a live WWAW spec audit.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="mb-3 text-xs font-medium text-slate-600">
                        {report.summary}
                      </p>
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
                            <div className="text-xs font-bold text-slate-900">
                              {c.label}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-600">
                              {c.message}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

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

              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-3 flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-teal-700" />
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        PII Boundary Guard Tester
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        Test{" "}
                        <code className="rounded bg-slate-100 px-1">
                          auditPayloadBoundary()
                        </code>{" "}
                        live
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
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <button
                      onClick={runBoundaryTest}
                      className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      Run Boundary Guard Audit
                    </button>

                    {boundaryError && (
                      <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                        {boundaryError}
                      </div>
                    )}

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
          </div>
        )}

        {/* TAB 2: MANIFEST BUILDER */}
        {tab === "builder" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Visual Manifest Builder
                </h2>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  Live Score: {builderReport.score}/100 ({builderReport.grade})
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Site Name
                  </label>
                  <input
                    value={builderSiteName}
                    onChange={(e) => setBuilderSiteName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={builderDesc}
                    onChange={(e) => setBuilderDesc(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      Network ID
                    </label>
                    <input
                      value={builderNetworkId}
                      onChange={(e) => setBuilderNetworkId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      Front Agent ID
                    </label>
                    <input
                      value={builderFrontAgent}
                      onChange={(e) => setBuilderFrontAgent(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    peer_policy.mode
                  </label>
                  <select
                    value={builderPolicyMode}
                    onChange={(e) =>
                      setBuilderPolicyMode(
                        e.target.value as "consent-required" | "closed" | "open"
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
                  >
                    <option value="consent-required">consent-required (Recommended)</option>
                    <option value="closed">closed</option>
                    <option value="open">open</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    allowed_peers (comma separated)
                  </label>
                  <input
                    value={builderAllowedPeers}
                    onChange={(e) => setBuilderAllowedPeers(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    rejected_fields (hard-blocked PII)
                  </label>
                  <input
                    value={builderRejectedFields}
                    onChange={(e) => setBuilderRejectedFields(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Generated <code className="font-mono text-teal-700">agent-manifest.json</code>
                </h2>
                <div className="flex gap-2">
                  <button
                    onClick={() => copyText("manifest", generatedManifest)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedKey === "manifest" ? "Copied!" : "Copy JSON"}
                  </button>
                  <button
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
              <pre className="max-h-[460px] overflow-auto rounded-xl bg-slate-950 p-4 font-mono text-[11px] text-emerald-300">
                {generatedManifest}
              </pre>
            </div>
          </div>
        )}

        {/* TAB 3: BADGE GENERATOR */}
        {tab === "badge" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              WWAW MVP Compliance SVG Badge Generator
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Automatically reflects your latest validated score ({badgeScore}/100, Grade{" "}
              {badgeGrade}). Download the SVG and embed it in any hackathon repository
              README.
            </p>

            <div className="mt-6 flex flex-col items-start gap-4 rounded-xl border border-slate-200 bg-slate-50 p-6">
              <div
                dangerouslySetInnerHTML={{ __html: badgeSvg }}
                className="drop-shadow-sm"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => copyText("svg", badgeSvg)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedKey === "svg" ? "Copied SVG!" : "Copy SVG Code"}
                </button>
                <button
                  onClick={() =>
                    downloadText("wwaw-badge.svg", badgeSvg, "image/svg+xml")
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download wwaw-badge.svg
                </button>
              </div>
              <pre className="w-full overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-sky-200">
                {`![WWAW MVP Compliance](./wwaw-badge.svg)`}
              </pre>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
