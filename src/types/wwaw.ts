export type PeerId = "housing_help" | "legal_aid" | "food_relief";

export type SupportedLanguage = "en" | "hi" | "gu" | "kn";

export type InferenceMode =
  | "hosted-gemini"
  | "byok-gemini"
  | "byok-otari"
  | "byok-openai"
  | "demo-offline";

export interface InferenceConfig {
  mode: InferenceMode;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export interface AgentManifest {
  spec_version?: string;
  site_name?: string;
  description?: string;
  homepage?: string;
  license?: string;
  runtime?: string;
  links_file?: string;
  networks?: Array<{
    id: string;
    name?: string;
    front_agent: string;
    definition_url: string;
    description?: string;
    capabilities?: string[];
    requires_user_consent?: boolean;
  }>;
  peer_policy?: {
    mode?: string;
    allowed_peers?: string[];
    require_explicit_field_consent?: boolean;
    accepted_scopes?: string[];
    rejected_fields?: string[];
  };
  inference?: {
    mode?: string;
    supported_providers?: string[];
    user_controls_keys?: boolean;
    stores_server_data?: boolean;
  };
}

export interface DiscoveredPeer {
  linkId: PeerId;
  label: string;
  manifest_url: string;
  network_id: string;
  trust_tier: string;
  requested_scopes: string[];
  description: string;
  ok: boolean;
  latencyMs?: number;
  corsHeader?: string;
  manifest?: AgentManifest;
  error?: string;
}

export interface TraceEvent {
  id: string;
  timestamp: string;
  source: string;
  target: string;
  type:
    | "discovery"
    | "consent"
    | "blocked_pii"
    | "peer_call"
    | "handoff"
    | "followup"
    | "synthesis"
    | "error";
  status: "ok" | "warn" | "blocked";
  summary: string;
  latencyMs?: number;
  sharedFields?: string[];
  blockedFields?: string[];
}

export interface PeerConsultationResult {
  peerId: PeerId;
  label: string;
  headline: string;
  summary: string;
  actionItems: string[];
  sharedFields: string[];
  blockedFields: string[];
  providerUsed: string;
  latencyMs: number;
  handoffSignal?: string;
}

export interface CitizenCaseData {
  situation: string;
  city_area: string;
  household_size: string;
  urgency_level: "Immediate (24-72h)" | "This Week" | "Planning Ahead";
  rent_status: string;
  notice_type: string;
  dietary_needs: string;
  email: string;
  phone: string;
  exact_street_address: string;
  ssn: string;
}

export interface ActionPlanResult {
  title: string;
  overview: string;
  language: SupportedLanguage;
  peerResults: PeerConsultationResult[];
  orderedNextSteps: string[];
  providerUsed: string;
  createdAt: string;
  chainedHandoffNote?: string;
}

export interface FollowUpEntry {
  id: string;
  question: string;
  answer: string;
  routedPeers: PeerId[];
  providerUsed: string;
  timestamp: string;
}

export interface MeshNodeStatus {
  browser: "idle" | "active" | "done";
  hub: "idle" | "active" | "done";
  consent: "idle" | "waiting" | "blocked" | "done";
  legal_aid: "idle" | "active" | "done";
  housing_help: "idle" | "active" | "done";
  food_relief: "idle" | "active" | "done";
  handoffActive: boolean;
  blockedPiiCount: number;
}
