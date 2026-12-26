"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Loader2,
  Home,
  Scale,
  UtensilsCrossed,
  ArrowRight,
  Lock,
  Radar,
} from "lucide-react";
import { auditPayloadBoundary } from "@wwaw/agent-lens";
import { Navbar } from "@/components/Navbar";
import { BYOKModal } from "@/components/BYOKModal";
import { ConsentGateModal } from "@/components/ConsentGateModal";
import { AgentGraphView } from "@/components/AgentGraphView";
import { discoverCivicAidNetwork } from "@/lib/runtimeClient";
import { runPeerInference } from "@/lib/llmProviders";
import {
  DEFAULT_INFERENCE_CONFIG,
  loadInferenceConfig,
  saveInferenceConfig,
} from "@/lib/storage";
import type {
  ActionPlanResult,
  CitizenCaseData,
  DiscoveredPeer,
  InferenceConfig,
  PeerId,
  TraceEvent,
} from "@/types/wwaw";

const INITIAL_CASE: CitizenCaseData = {
  situation:
    "I received a 7-day rent payment notice after missing work this month. We have a family of 3 and need help keeping our apartment, understanding our tenant rights, and getting groceries this week.",
  city_area: "Bengaluru South",
  household_size: "3 people",
  urgency_level: "Immediate (24-72h)",
  rent_status: "1 month behind",
  notice_type: "7-day pay-or-quit notice",
  dietary_needs: "Vegetarian",
  email: "resident.example@mail.com",
  phone: "+91 9876543210",
  exact_street_address: "42 Sample Residency, Flat 3B",
  ssn: "XXXX-XXXX-9912",
};

const PEER_META: Record<
  PeerId,
  { icon: typeof Home; color: string; role: string; instructions: string }
> = {
  housing_help: {
    icon: Home,
    color: "text-blue-700 bg-blue-50 border-blue-200",
    role: "Housing Stability Specialist",
    instructions:
      "Recommend emergency rental assistance, rapid diversion hotlines, and required documents. Never request SSN or bank numbers.",
  },
  legal_aid: {
    icon: Scale,
    color: "text-indigo-700 bg-indigo-50 border-indigo-200",
    role: "Tenant Rights Information Guide",
    instructions:
      "Provide plain-language tenant rights guidance (not formal legal representation), notice response deadlines, and free legal clinic intake steps.",
  },
  food_relief: {
    icon: UtensilsCrossed,
    color: "text-emerald-700 bg-emerald-50 border-emerald-200",
    role: "Basic Needs & Benefits Specialist",
    instructions:
      "Suggest immediate food pantry access, hot meal schedules, utility hardship funds, and rapid nutrition/benefit screening.",
  },
};

function nowTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function HomePage() {
  const [inferenceConfig, setInferenceConfig] = useState<InferenceConfig>(
    DEFAULT_INFERENCE_CONFIG
  );
  const [byokOpen, setByokOpen] = useState(false);

  const [peers, setPeers] = useState<DiscoveredPeer[]>([]);
  const [discovering, setDiscovering] = useState(true);
  const [selectedPeers, setSelectedPeers] = useState<Set<PeerId>>(
    new Set(["housing_help", "legal_aid", "food_relief"])
  );

  const [caseData, setCaseData] = useState<CitizenCaseData>(INITIAL_CASE);
  const [consentOpen, setConsentOpen] = useState(false);
  const [consulting, setConsulting] = useState(false);
  const [traces, setTraces] = useState<TraceEvent[]>([]);
  const [plan, setPlan] = useState<ActionPlanResult | null>(null);

  const pushTrace = (event: Omit<TraceEvent, "id" | "timestamp">) => {
    setTraces((prev) => [
      {
        ...event,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: nowTime(),
      },
      ...prev,
    ]);
  };

  useEffect(() => {
    setInferenceConfig(loadInferenceConfig());
  }, []);

  useEffect(() => {
    let active = true;
    discoverCivicAidNetwork()
      .then((res) => {
        if (!active) return;
        setPeers(res.peers);
        pushTrace({
          source: "browser",
          target: "civicaid_hub",
          type: "discovery",
          status: "ok",
          latencyMs: res.hub.latencyMs,
          summary: `Loaded /agent-manifest.json (CORS: ${res.hub.corsHeader}) & discovered ${
            res.peers.filter((p) => p.ok).length
          }/${res.peers.length} peer networks.`,
        });
      })
      .catch((err) => {
        if (!active) return;
        pushTrace({
          source: "browser",
          target: "civicaid_hub",
          type: "error",
          status: "blocked",
          summary: err instanceof Error ? err.message : "Failed to load hub manifest.",
        });
      })
      .finally(() => {
        if (active) setDiscovering(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const togglePeer = (id: PeerId) => {
    const next = new Set(selectedPeers);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedPeers(next);
  };

  const activePeerObjects = peers.filter(
    (p) => p.ok && selectedPeers.has(p.linkId)
  );

  const handleStartConsult = () => {
    if (activePeerObjects.length === 0) return;
    pushTrace({
      source: "civicaid_coordinator",
      target: "consent_gate",
      type: "consent",
      status: "warn",
      summary: `Paused before contacting ${activePeerObjects.length} peer site(s). Waiting for explicit visitor field approval.`,
    });
    setConsentOpen(true);
  };

  const handleConfirmConsent = async (approvedKeys: string[]) => {
    setConsentOpen(false);
    setConsulting(true);
    setPlan(null);

    try {
      const payloadRecord: Record<string, string> = {
        city_area: caseData.city_area,
        household_size: caseData.household_size,
        urgency_level: caseData.urgency_level,
        rent_status: caseData.rent_status,
        notice_type: caseData.notice_type,
        dietary_needs: caseData.dietary_needs,
        email: caseData.email,
        phone: caseData.phone,
        exact_street_address: caseData.exact_street_address,
        ssn: caseData.ssn,
      };

      const peerResults = await Promise.all(
        activePeerObjects.map(async (peer) => {
          const rejectedByPolicy = peer.manifest?.peer_policy?.rejected_fields ?? [];
          const boundary = auditPayloadBoundary(
            payloadRecord,
            approvedKeys,
            rejectedByPolicy
          );

          if (boundary.blocked.length > 0) {
            pushTrace({
              source: "privacy_guardian",
              target: peer.linkId,
              type: "blocked_pii",
              status: "blocked",
              summary: `Redacted ${boundary.blocked.length} field(s) before calling ${peer.label} (enforced consent & peer_policy).`,
              blockedFields: boundary.blocked.map((b) => b.key),
            });
          }

          const meta = PEER_META[peer.linkId];
          const t0 = performance.now();
          const res = await runPeerInference({
            peerId: peer.linkId,
            peerRole: meta.role,
            peerInstructions: meta.instructions,
            situation: caseData.situation,
            sharedFields: boundary.shared,
            config: inferenceConfig,
          });
          const latencyMs = Math.round(performance.now() - t0);

          pushTrace({
            source: "civicaid_coordinator",
            target: peer.linkId,
            type: "peer_call",
            status: "ok",
            latencyMs,
            summary: `${peer.label} responded via ${res.providerUsed}.`,
            sharedFields: Object.keys(boundary.shared),
          });

          return {
            peerId: peer.linkId,
            label: peer.label,
            headline: res.headline,
            summary: res.summary,
            actionItems: res.actionItems,
            sharedFields: Object.keys(boundary.shared),
            blockedFields: boundary.blocked.map((b) => b.key),
            providerUsed: res.providerUsed,
            latencyMs,
          };
        })
      );

      const orderedNextSteps = peerResults.flatMap((r) =>
        r.actionItems.slice(0, 2).map((item) => `[${r.label}] ${item}`)
      );

      pushTrace({
        source: "civicaid_coordinator",
        target: "resident_plan",
        type: "synthesis",
        status: "ok",
        summary: `Synthesized unified action plan from ${peerResults.length} independent peer network(s).`,
      });

      setPlan({
        title: "Your Consent-Protected CivicAid Action Plan",
        overview: `Consulted ${peerResults.length} federated open-agentic peer site(s) directly in your browser. Zero personal data was stored on a server database.`,
        peerResults,
        orderedNextSteps,
        providerUsed: peerResults[0]?.providerUsed || "demo-offline",
        createdAt: nowTime(),
      });
    } finally {
      setConsulting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        inferenceConfig={inferenceConfig}
        onOpenByok={() => setByokOpen(true)}
      />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {/* Hero */}
        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 border border-teal-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                Zero server database · Consent-gated peer agents · WWAW MVP Spec
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Describe your situation once. Let independent public-service agents
                collaborate — <span className="text-teal-700">only with your consent.</span>
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                CivicAid discovers 3 conforming peer sites (Housing, Legal Aid, and Food
                Relief) via <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">agent-manifest.json</code>, pauses at a
                field-level Consent Gate, and streams every cross-site call into{" "}
                <strong className="text-slate-900">AgentLens</strong>.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/agentlens"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-800 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-900"
              >
                <Radar className="h-4 w-4 text-teal-700" />
                Open AgentLens Studio
              </Link>
              <a
                href="/agent-manifest.json"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800"
              >
                View Live Manifest
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left column: Intake + Action Plan */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    1. Tell CivicAid what you need
                  </h2>
                  <p className="text-xs text-slate-500">
                    Sample sensitive fields are pre-filled to demonstrate AgentLens PII
                    redaction in the Consent Gate.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                  <Lock className="h-3 w-3" /> Browser-only
                </span>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Your situation
                  </label>
                  <textarea
                    rows={3}
                    value={caseData.situation}
                    onChange={(e) =>
                      setCaseData({ ...caseData, situation: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      City / Area
                    </label>
                    <input
                      value={caseData.city_area}
                      onChange={(e) =>
                        setCaseData({ ...caseData, city_area: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Household Size
                    </label>
                    <input
                      value={caseData.household_size}
                      onChange={(e) =>
                        setCaseData({ ...caseData, household_size: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Urgency
                    </label>
                    <select
                      value={caseData.urgency_level}
                      onChange={(e) =>
                        setCaseData({
                          ...caseData,
                          urgency_level: e.target.value as CitizenCaseData["urgency_level"],
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                    >
                      <option>Immediate (24-72h)</option>
                      <option>This Week</option>
                      <option>Planning Ahead</option>
                    </select>
                  </div>
                </div>

                {/* Sensitive PII demo fields */}
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
                  <div className="mb-2 text-[11px] font-bold text-amber-900">
                    Optional private fields (watch the Consent Gate redact these by default!)
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      value={caseData.email}
                      onChange={(e) =>
                        setCaseData({ ...caseData, email: e.target.value })
                      }
                      placeholder="Email"
                      className="rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 font-mono text-[11px]"
                    />
                    <input
                      value={caseData.phone}
                      onChange={(e) =>
                        setCaseData({ ...caseData, phone: e.target.value })
                      }
                      placeholder="Phone"
                      className="rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 font-mono text-[11px]"
                    />
                    <input
                      value={caseData.exact_street_address}
                      onChange={(e) =>
                        setCaseData({
                          ...caseData,
                          exact_street_address: e.target.value,
                        })
                      }
                      placeholder="Exact street address"
                      className="rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 font-mono text-[11px]"
                    />
                    <input
                      value={caseData.ssn}
                      onChange={(e) =>
                        setCaseData({ ...caseData, ssn: e.target.value })
                      }
                      placeholder="SSN / Govt ID"
                      className="rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 font-mono text-[11px]"
                    />
                  </div>
                </div>

                {/* Peer selection */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      2. Discovered Peer Agent Networks
                    </span>
                    {discovering && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Loader2 className="h-3 w-3 animate-spin" /> Discovering...
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {peers.map((peer) => {
                      const meta = PEER_META[peer.linkId];
                      const Icon = meta.icon;
                      const active = selectedPeers.has(peer.linkId);
                      return (
                        <button
                          key={peer.linkId}
                          type="button"
                          onClick={() => togglePeer(peer.linkId)}
                          className={`rounded-xl border p-3 text-left transition ${
                            active
                              ? "border-teal-600 bg-teal-50/60 ring-1 ring-teal-600"
                              : "border-slate-200 bg-white hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border ${meta.color}`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="text-[10px] font-bold text-emerald-700">
                              {peer.latencyMs ? `${peer.latencyMs}ms` : "ready"}
                            </span>
                          </div>
                          <div className="mt-2 text-xs font-bold text-slate-900">
                            {peer.label}
                          </div>
                          <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">
                            {peer.description}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={consulting || activePeerObjects.length === 0}
                  onClick={handleStartConsult}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-50"
                >
                  {consulting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Consulting Peer Agent Networks...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Find Support &amp; Consult Peers ({activePeerObjects.length})
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Synthesized Action Plan */}
            {plan && (
              <div className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      Unified Action Plan Ready
                    </div>
                    <h2 className="mt-1 text-lg font-extrabold text-slate-900">
                      {plan.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600">{plan.overview}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-600">
                    {plan.providerUsed}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {plan.peerResults.map((pr) => {
                    const meta = PEER_META[pr.peerId];
                    const Icon = meta.icon;
                    return (
                      <div
                        key={pr.peerId}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border ${meta.color}`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <div>
                              <div className="text-xs font-bold text-slate-900">
                                {pr.label}
                              </div>
                              <div className="text-[11px] font-semibold text-slate-700">
                                {pr.headline}
                              </div>
                            </div>
                          </div>
                          <span className="text-[10px] font-semibold text-slate-500">
                            {pr.blockedFields.length} blocked · {pr.sharedFields.length}{" "}
                            shared · {pr.latencyMs}ms
                          </span>
                        </div>

                        <p className="mt-2 text-xs leading-relaxed text-slate-600">
                          {pr.summary}
                        </p>

                        <ul className="mt-3 space-y-1.5">
                          {pr.actionItems.map((item, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 text-xs text-slate-800"
                            >
                              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right column: AgentLens Live Trace */}
          <div className="space-y-4 lg:col-span-5">
            <AgentGraphView traces={traces} />

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">
                Why This Needs the Open Agentic Web
              </h3>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
                <li>
                  • <strong>No central silo:</strong> Housing, Legal Aid, and Food
                  Relief publish independent{" "}
                  <code className="rounded bg-slate-100 px-1">agent-manifest.json</code>{" "}
                  files.
                </li>
                <li>
                  • <strong>Client-side execution:</strong> Runs via{" "}
                  <code className="rounded bg-slate-100 px-1">/runtime.js</code> with
                  explicit CORS headers and zero backend DB.
                </li>
                <li>
                  • <strong>Reusable community tool:</strong> Check{" "}
                  <Link
                    href="/agentlens"
                    className="font-semibold text-teal-700 underline"
                  >
                    AgentLens Studio
                  </Link>{" "}
                  to validate <em>any</em> WWAW website URL.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </main>

      <BYOKModal
        open={byokOpen}
        config={inferenceConfig}
        onClose={() => setByokOpen(false)}
        onSave={(next) => {
          setInferenceConfig(next);
          saveInferenceConfig(next);
        }}
      />

      <ConsentGateModal
        open={consentOpen}
        peers={activePeerObjects}
        caseData={caseData}
        onCancel={() => setConsentOpen(false)}
        onConfirm={handleConfirmConsent}
      />
    </div>
  );
}
