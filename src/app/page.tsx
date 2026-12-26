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
  Globe,
  Download,
  FileJson,
  Send,
  GitBranch,
} from "lucide-react";
import { auditPayloadBoundary } from "@wwaw/agent-lens";
import { Navbar } from "@/components/Navbar";
import { BYOKModal } from "@/components/BYOKModal";
import { ConsentGateModal } from "@/components/ConsentGateModal";
import { AgentGraphView } from "@/components/AgentGraphView";
import { AgentMeshGraph } from "@/components/AgentMeshGraph";
import { discoverCivicAidNetwork } from "@/lib/runtimeClient";
import {
  LANGUAGE_LABELS,
  routeFollowUpPeers,
  runFollowUpInference,
  runPeerInference,
} from "@/lib/llmProviders";
import {
  DEFAULT_INFERENCE_CONFIG,
  loadInferenceConfig,
  saveInferenceConfig,
} from "@/lib/storage";
import type {
  ActionPlanResult,
  CitizenCaseData,
  DiscoveredPeer,
  FollowUpEntry,
  InferenceConfig,
  MeshNodeStatus,
  PeerConsultationResult,
  PeerId,
  SupportedLanguage,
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

const INITIAL_MESH: MeshNodeStatus = {
  browser: "done",
  hub: "idle",
  consent: "idle",
  legal_aid: "idle",
  housing_help: "idle",
  food_relief: "idle",
  handoffActive: false,
  blockedPiiCount: 0,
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
      "Recommend emergency rental assistance, rapid diversion hotlines, and required documents. If an upstream Legal Aid eviction signal is provided, explicitly prioritize rapid eviction-diversion support.",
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

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function HomePage() {
  const [inferenceConfig, setInferenceConfig] = useState<InferenceConfig>(
    DEFAULT_INFERENCE_CONFIG
  );
  const [byokOpen, setByokOpen] = useState(false);

  const [language, setLanguage] = useState<SupportedLanguage>("en");
  const [peers, setPeers] = useState<DiscoveredPeer[]>([]);
  const [discovering, setDiscovering] = useState(true);
  const [selectedPeers, setSelectedPeers] = useState<Set<PeerId>>(
    new Set(["housing_help", "legal_aid", "food_relief"])
  );

  const [caseData, setCaseData] = useState<CitizenCaseData>(INITIAL_CASE);
  const [consentOpen, setConsentOpen] = useState(false);
  const [consulting, setConsulting] = useState(false);
  const [traces, setTraces] = useState<TraceEvent[]>([]);
  const [mesh, setMesh] = useState<MeshNodeStatus>(INITIAL_MESH);
  const [plan, setPlan] = useState<ActionPlanResult | null>(null);
  const [lastAuditReceipt, setLastAuditReceipt] = useState<Record<string, unknown> | null>(null);

  // Follow-up negotiation state
  const [followUpInput, setFollowUpInput] = useState("");
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUps, setFollowUps] = useState<FollowUpEntry[]>([]);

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
    setMesh((m) => ({ ...m, hub: "active" }));
    discoverCivicAidNetwork()
      .then((res) => {
        if (!active) return;
        setPeers(res.peers);
        setMesh((m) => ({ ...m, hub: "done" }));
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
        setMesh((m) => ({ ...m, hub: "idle" }));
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
    setMesh((m) => ({ ...m, hub: "done", consent: "waiting" }));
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
    setFollowUps([]);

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

      const peerById = new Map(activePeerObjects.map((p) => [p.linkId, p]));
      const auditEntries: Array<{
        peerId: PeerId;
        shared: string[];
        blocked: Array<{ key: string; reason: string }>;
      }> = [];
      let totalBlockedUnique = new Set<string>();

      const consultSinglePeer = async (
        peer: DiscoveredPeer,
        upstreamSignal?: string
      ): Promise<PeerConsultationResult> => {
        const rejectedByPolicy = peer.manifest?.peer_policy?.rejected_fields ?? [];
        const boundary = auditPayloadBoundary(
          payloadRecord,
          approvedKeys,
          rejectedByPolicy
        );

        auditEntries.push({
          peerId: peer.linkId,
          shared: Object.keys(boundary.shared),
          blocked: boundary.blocked.map((b) => ({ key: b.key, reason: b.reason })),
        });
        boundary.blocked.forEach((b) => totalBlockedUnique.add(b.key));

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

        setMesh((m) => ({
          ...m,
          consent: "done",
          blockedPiiCount: totalBlockedUnique.size,
          [peer.linkId]: "active",
        }));

        const meta = PEER_META[peer.linkId];
        const t0 = performance.now();
        const res = await runPeerInference({
          peerId: peer.linkId,
          peerRole: meta.role,
          peerInstructions: meta.instructions,
          situation: caseData.situation,
          sharedFields: boundary.shared,
          config: inferenceConfig,
          language,
          upstreamSignal,
        });
        const latencyMs = Math.round(performance.now() - t0);

        setMesh((m) => ({ ...m, [peer.linkId]: "done" }));

        pushTrace({
          source: upstreamSignal ? "legal_aid->hub" : "civicaid_coordinator",
          target: peer.linkId,
          type: "peer_call",
          status: "ok",
          latencyMs,
          summary: `${peer.label} responded via ${res.providerUsed}${
            upstreamSignal ? " (using Stage-1 Legal Aid signal)" : ""
          }.`,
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
          handoffSignal: res.handoffSignal,
        };
      };

      const orderedResults: PeerConsultationResult[] = [];
      let chainedHandoffNote: string | undefined;
      let legalSignal: string | undefined;

      // Stage 1: Legal Aid runs first (alongside Food Relief in parallel) to enable true chained handoff
      const stage1Tasks: Array<Promise<void>> = [];

      const legalPeer = peerById.get("legal_aid");
      if (legalPeer) {
        stage1Tasks.push(
          consultSinglePeer(legalPeer).then((res) => {
            orderedResults.push(res);
            legalSignal = res.handoffSignal;
          })
        );
      }

      const reliefPeer = peerById.get("food_relief");
      if (reliefPeer) {
        stage1Tasks.push(
          consultSinglePeer(reliefPeer).then((res) => {
            orderedResults.push(res);
          })
        );
      }

      await Promise.all(stage1Tasks);

      // Stage 2: Housing Help receives the sanitized, PII-free handoff signal from Legal Aid
      const housingPeer = peerById.get("housing_help");
      if (housingPeer) {
        if (legalSignal) {
          setMesh((m) => ({ ...m, handoffActive: true }));
          chainedHandoffNote = `Legal Aid passed sanitized signal "${legalSignal}" (zero PII) to Housing Help.`;
          pushTrace({
            source: "legal_aid",
            target: "housing_help",
            type: "handoff",
            status: "ok",
            summary: `2-stage agent handoff: "${legalSignal}" passed with zero PII to prioritize eviction-diversion support.`,
          });
        }
        const housingRes = await consultSinglePeer(housingPeer, legalSignal);
        orderedResults.unshift(housingRes);
        setMesh((m) => ({ ...m, handoffActive: false }));
      }

      const orderedNextSteps = orderedResults.flatMap((r) =>
        r.actionItems.slice(0, 2).map((item) => `[${r.label}] ${item}`)
      );

      setLastAuditReceipt({
        spec_version: "0.1.0-mvp",
        generated_at: new Date().toISOString(),
        language,
        stores_server_data: false,
        approved_keys: approvedKeys,
        chained_handoff_signal: legalSignal ?? null,
        peer_audits: auditEntries,
      });

      pushTrace({
        source: "civicaid_coordinator",
        target: "resident_plan",
        type: "synthesis",
        status: "ok",
        summary: `Synthesized unified action plan (${LANGUAGE_LABELS[language]}) from ${orderedResults.length} peer network(s).`,
      });

      setPlan({
        title: "Your Consent-Protected CivicAid Action Plan",
        overview: `Consulted ${orderedResults.length} federated open-agentic peer site(s) in ${LANGUAGE_LABELS[language]}. Zero personal data was stored on a server database.`,
        language,
        peerResults: orderedResults,
        orderedNextSteps,
        providerUsed: orderedResults[0]?.providerUsed || "demo-offline",
        createdAt: nowTime(),
        chainedHandoffNote,
      });
    } finally {
      setConsulting(false);
    }
  };

  const handleFollowUp = async () => {
    const q = followUpInput.trim();
    if (!q || !plan) return;
    setFollowUpLoading(true);
    setFollowUpInput("");

    try {
      const available = plan.peerResults.map((p) => p.peerId);
      const routedPeers = routeFollowUpPeers(q, available);
      const summary = plan.peerResults
        .map((p) => `${p.label}: ${p.headline} — ${p.summary}`)
        .join("\n");

      const res = await runFollowUpInference({
        question: q,
        routedPeers,
        planSummary: summary,
        language,
        config: inferenceConfig,
      });

      pushTrace({
        source: "civicaid_coordinator",
        target: routedPeers.join("+"),
        type: "followup",
        status: "ok",
        summary: `Dynamically routed follow-up question to ${routedPeers.length} peer(s) via ${res.providerUsed}.`,
      });

      setFollowUps((prev) => [
        ...prev,
        {
          id: `${Date.now()}`,
          question: q,
          answer: res.answer,
          routedPeers,
          providerUsed: res.providerUsed,
          timestamp: nowTime(),
        },
      ]);
    } finally {
      setFollowUpLoading(false);
    }
  };

  const exportMarkdownPlan = () => {
    if (!plan) return;
    const lines = [
      `# ${plan.title}`,
      `> Generated: ${plan.createdAt} · Language: ${LANGUAGE_LABELS[plan.language]} · Provider: ${plan.providerUsed}`,
      "",
      plan.overview,
      plan.chainedHandoffNote ? `\n**Chained Handoff:** ${plan.chainedHandoffNote}` : "",
      "",
      ...plan.peerResults.flatMap((pr) => [
        `## ${pr.label} — ${pr.headline}`,
        pr.summary,
        "",
        ...pr.actionItems.map((i) => `- ${i}`),
        "",
      ]),
    ];
    downloadBlob("civicaid-action-plan.md", lines.join("\n"), "text/markdown");
  };

  const exportPrivacyReceipt = () => {
    if (!lastAuditReceipt) return;
    downloadBlob(
      "civicaid-consent-receipt.json",
      JSON.stringify(lastAuditReceipt, null, 2),
      "application/json"
    );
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
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                Zero server database · 2-stage peer handoff · WWAW MVP Spec
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Describe your situation once. Let independent public-service agents
                collaborate —{" "}
                <span className="text-teal-700">only with your consent.</span>
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                CivicAid discovers 3 conforming peer sites (Housing, Legal Aid, and Food
                Relief), runs a <strong>2-stage Legal → Housing chained handoff</strong> with zero
                PII leakage, supports 4 languages, and streams every cross-site call
                into <strong className="text-slate-900">AgentLens</strong>.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/agentlens"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-800 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-900"
              >
                <Radar className="h-4 w-4 text-teal-700" />
                AgentLens Studio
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
          {/* Left column: Intake + Action Plan + Follow-up */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    1. Tell CivicAid what you need
                  </h2>
                  <p className="text-xs text-slate-500">
                    Sample private fields are pre-filled to demonstrate Consent Gate PII
                    redaction live.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
                    <Globe className="h-3.5 w-3.5 text-teal-700" />
                    <select
                      value={language}
                      onChange={(e) =>
                        setLanguage(e.target.value as SupportedLanguage)
                      }
                      aria-label="Response language"
                      className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none"
                    >
                      {(Object.entries(LANGUAGE_LABELS) as Array<[SupportedLanguage, string]>).map(
                        ([code, label]) => (
                          <option key={code} value={code}>
                            {label}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                    <Lock className="h-3 w-3" /> Browser-only
                  </span>
                </div>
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
                      Running 2-Stage Peer Agent Consultation...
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

            {/* Synthesized Action Plan + Exports */}
            {plan && (
              <div className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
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
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-600">
                      {plan.providerUsed}
                    </span>
                    <button
                      onClick={exportMarkdownPlan}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Download className="h-3 w-3" /> Plan .md
                    </button>
                    <button
                      onClick={exportPrivacyReceipt}
                      className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                    >
                      <FileJson className="h-3 w-3" /> Audit Receipt
                    </button>
                  </div>
                </div>

                {plan.chainedHandoffNote && (
                  <div className="flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs text-teal-900">
                    <GitBranch className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                    <span>
                      <strong>2-Stage Peer Handoff Completed:</strong>{" "}
                      {plan.chainedHandoffNote}
                    </span>
                  </div>
                )}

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

                {/* Follow-up negotiation chat */}
                <div className="border-t border-slate-200 pt-4">
                  <h3 className="text-sm font-bold text-slate-900">
                    Ask a Follow-Up Question
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    The Coordinator dynamically routes your question only to the relevant
                    peer agent(s).
                  </p>

                  {followUps.length > 0 && (
                    <div className="mt-3 space-y-2.5">
                      {followUps.map((f) => (
                        <div
                          key={f.id}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                        >
                          <div className="font-bold text-slate-900">Q: {f.question}</div>
                          <div className="mt-1 whitespace-pre-line text-slate-700">
                            {f.answer}
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] font-semibold text-teal-800">
                            <span>Routed to: {f.routedPeers.join(", ")}</span>
                            <span className="text-slate-400">· {f.providerUsed}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 flex gap-2">
                    <input
                      value={followUpInput}
                      onChange={(e) => setFollowUpInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleFollowUp()}
                      placeholder="e.g., What documents should I bring to the legal clinic?"
                      className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-xs focus:border-teal-600 focus:outline-none"
                    />
                    <button
                      disabled={followUpLoading || !followUpInput.trim()}
                      onClick={handleFollowUp}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {followUpLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      Ask
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right column: Animated Mesh Graph + Live Trace */}
          <div className="space-y-4 lg:col-span-5">
            <AgentMeshGraph status={mesh} />
            <AgentGraphView traces={traces} />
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
        onCancel={() => {
          setConsentOpen(false);
          setMesh((m) => ({ ...m, consent: "idle" }));
        }}
        onConfirm={handleConfirmConsent}
      />
    </div>
  );
}
