"use client";

import type { MeshNodeStatus } from "@/types/wwaw";

interface AgentMeshGraphProps {
  status: MeshNodeStatus;
}

function nodeColors(state: string) {
  switch (state) {
    case "active":
    case "waiting":
      return { fill: "#fef3c7", stroke: "#d97706", text: "#92400e", dot: "#f59e0b" };
    case "blocked":
      return { fill: "#ffe4e6", stroke: "#e11d48", text: "#9f1239", dot: "#e11d48" };
    case "done":
      return { fill: "#d1fae5", stroke: "#059669", text: "#065f46", dot: "#10b981" };
    default:
      return { fill: "#f8fafc", stroke: "#cbd5e1", text: "#334155", dot: "#94a3b8" };
  }
}

export function AgentMeshGraph({ status }: AgentMeshGraphProps) {
  const b = nodeColors(status.browser);
  const h = nodeColors(status.hub);
  const c = nodeColors(status.consent);
  const l = nodeColors(status.legal_aid);
  const ho = nodeColors(status.housing_help);
  const f = nodeColors(status.food_relief);

  const handoffStroke = status.handoffActive
    ? "#0d9488"
    : status.housing_help === "done" && status.legal_aid === "done"
    ? "#059669"
    : "#cbd5e1";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Live Agent Mesh Topology
          </h3>
          <p className="text-[11px] text-slate-500">
            2-stage chained handoff: Legal Aid → Housing Help (sanitized signal)
          </p>
        </div>
        {status.blockedPiiCount > 0 && (
          <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
            {status.blockedPiiCount} PII Blocked
          </span>
        )}
      </div>

      <svg
        viewBox="0 0 600 235"
        className="h-auto w-full rounded-xl border border-slate-100 bg-slate-50/70"
        role="img"
        aria-label="Live federated agent mesh graph"
      >
        <defs>
          <marker
            id="arrow-teal"
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="4"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 Z" fill="#0d9488" />
          </marker>
          <marker
            id="arrow-muted"
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="4"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 Z" fill="#94a3b8" />
          </marker>
        </defs>

        {/* Edges */}
        <line
          x1="108"
          y1="117"
          x2="152"
          y2="117"
          stroke={status.hub !== "idle" ? "#0d9488" : "#cbd5e1"}
          strokeWidth="2.5"
          strokeDasharray={status.hub === "active" ? "5 4" : undefined}
          markerEnd="url(#arrow-teal)"
        />
        <line
          x1="268"
          y1="117"
          x2="312"
          y2="117"
          stroke={status.consent !== "idle" ? "#d97706" : "#cbd5e1"}
          strokeWidth="2.5"
          strokeDasharray={status.consent === "waiting" ? "5 4" : undefined}
          markerEnd="url(#arrow-teal)"
        />

        {/* Consent -> Peers */}
        <path
          d="M428 100 C455 100, 455 46, 476 46"
          fill="none"
          stroke={status.legal_aid !== "idle" ? "#0d9488" : "#cbd5e1"}
          strokeWidth="2.2"
          strokeDasharray={status.legal_aid === "active" ? "5 4" : undefined}
          markerEnd="url(#arrow-muted)"
        />
        <path
          d="M428 117 L476 117"
          fill="none"
          stroke={status.housing_help !== "idle" ? "#0d9488" : "#cbd5e1"}
          strokeWidth="2.2"
          strokeDasharray={status.housing_help === "active" ? "5 4" : undefined}
          markerEnd="url(#arrow-muted)"
        />
        <path
          d="M428 134 C455 134, 455 188, 476 188"
          fill="none"
          stroke={status.food_relief !== "idle" ? "#0d9488" : "#cbd5e1"}
          strokeWidth="2.2"
          strokeDasharray={status.food_relief === "active" ? "5 4" : undefined}
          markerEnd="url(#arrow-muted)"
        />

        {/* Stage 1 -> Stage 2 Chained Handoff (Legal -> Housing) */}
        <path
          d="M532 71 L532 91"
          fill="none"
          stroke={handoffStroke}
          strokeWidth="2.6"
          strokeDasharray={status.handoffActive ? "4 3" : undefined}
          markerEnd="url(#arrow-teal)"
        />
        <text
          x="541"
          y="85"
          fontSize="8.5"
          fontWeight="700"
          fill={status.handoffActive ? "#0f766e" : "#64748b"}
        >
          handoff
        </text>

        {/* Browser Node */}
        <g transform="translate(14, 90)">
          <rect width="94" height="54" rx="12" fill={b.fill} stroke={b.stroke} strokeWidth="2" />
          <circle cx="14" cy="15" r="4" fill={b.dot} />
          <text x="24" y="18" fontSize="9.5" fontWeight="700" fill={b.text}>Browser</text>
          <text x="14" y="34" fontSize="8.5" fill="#64748b">BYOK / Zero DB</text>
        </g>

        {/* Hub Node */}
        <g transform="translate(154, 90)">
          <rect width="114" height="54" rx="12" fill={h.fill} stroke={h.stroke} strokeWidth="2" />
          <circle cx="14" cy="15" r="4" fill={h.dot} />
          <text x="24" y="18" fontSize="9.5" fontWeight="700" fill={h.text}>CivicAid Hub</text>
          <text x="14" y="34" fontSize="8.5" fill="#64748b">Coordinator</text>
        </g>

        {/* Consent Gate Node */}
        <g transform="translate(314, 86)">
          <rect width="114" height="62" rx="12" fill={c.fill} stroke={c.stroke} strokeWidth="2" />
          <circle cx="14" cy="16" r="4" fill={c.dot} />
          <text x="24" y="19" fontSize="9.5" fontWeight="700" fill={c.text}>Consent Gate</text>
          <text x="14" y="35" fontSize="8.5" fill="#64748b">PII Guard +</text>
          <text x="14" y="47" fontSize="8.5" fill="#64748b">peer_policy</text>
        </g>

        {/* Peer 1: Legal Aid (Stage 1) */}
        <g transform="translate(478, 22)">
          <rect width="108" height="48" rx="10" fill={l.fill} stroke={l.stroke} strokeWidth="2" />
          <circle cx="13" cy="14" r="3.5" fill={l.dot} />
          <text x="22" y="17" fontSize="9.5" fontWeight="700" fill={l.text}>Legal Aid</text>
          <text x="13" y="32" fontSize="8" fill="#64748b">Stage 1 · Notice</text>
        </g>

        {/* Peer 2: Housing Help (Stage 2) */}
        <g transform="translate(478, 93)">
          <rect width="108" height="48" rx="10" fill={ho.fill} stroke={ho.stroke} strokeWidth="2" />
          <circle cx="13" cy="14" r="3.5" fill={ho.dot} />
          <text x="22" y="17" fontSize="9.5" fontWeight="700" fill={ho.text}>Housing Help</text>
          <text x="13" y="32" fontSize="8" fill="#64748b">Stage 2 · Shelter</text>
        </g>

        {/* Peer 3: Food & Relief */}
        <g transform="translate(478, 164)">
          <rect width="108" height="48" rx="10" fill={f.fill} stroke={f.stroke} strokeWidth="2" />
          <circle cx="13" cy="14" r="3.5" fill={f.dot} />
          <text x="22" y="17" fontSize="9.5" fontWeight="700" fill={f.text}>Food &amp; Relief</text>
          <text x="13" y="32" fontSize="8" fill="#64748b">Parallel · Pantry</text>
        </g>
      </svg>
    </div>
  );
}
