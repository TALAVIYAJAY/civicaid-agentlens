export type CheckStatus = "pass" | "warn" | "fail";

export interface ValidationCheck {
  id: string;
  label: string;
  status: CheckStatus;
  message: string;
  weight: number;
}

export interface ManifestValidationReport {
  valid: boolean;
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  summary: string;
  checks: ValidationCheck[];
  detectedNetworks: number;
  peerPolicyMode: string;
  allowedPeersCount: number;
  corsReady: boolean;
  checkedAt: string;
}

export interface ValidateOptions {
  corsHeader?: string | null;
  sourceUrl?: string;
}

export function validateAgentManifest(
  input: unknown,
  options: ValidateOptions = {}
): ManifestValidationReport {
  const checks: ValidationCheck[] = [];

  const isObj = typeof input === "object" && input !== null && !Array.isArray(input);
  const manifest = isObj ? (input as Record<string, unknown>) : {};

  checks.push({
    id: "json-object",
    label: "Valid JSON Object",
    status: isObj ? "pass" : "fail",
    message: isObj
      ? "Manifest parses cleanly as a JSON object."
      : "Manifest root must be a JSON object.",
    weight: 10,
  });

  const hasSpecVersion =
    typeof manifest.spec_version === "string" && manifest.spec_version.trim().length > 0;
  checks.push({
    id: "spec-version",
    label: "Spec Version Declared",
    status: hasSpecVersion ? "pass" : "warn",
    message: hasSpecVersion
      ? `Declared spec_version: ${String(manifest.spec_version)}.`
      : "Missing spec_version field (recommended: 0.1.0-mvp).",
    weight: 10,
  });

  const hasSiteName =
    typeof manifest.site_name === "string" && manifest.site_name.trim().length > 0;
  checks.push({
    id: "site-name",
    label: "Site Identity",
    status: hasSiteName ? "pass" : "fail",
    message: hasSiteName
      ? `Site name: "${String(manifest.site_name)}".`
      : "Missing site_name field.",
    weight: 10,
  });

  const hasRuntime =
    typeof manifest.runtime === "string" && manifest.runtime.trim().length > 0;
  checks.push({
    id: "browser-runtime",
    label: "Browser Runtime Entry",
    status: hasRuntime ? "pass" : "fail",
    message: hasRuntime
      ? `Runtime file declared at ${String(manifest.runtime)}.`
      : "Missing runtime file path (required for browser execution).",
    weight: 15,
  });

  const networks = Array.isArray(manifest.networks) ? manifest.networks : [];
  const validNetworks = networks.filter((net) => {
    if (typeof net !== "object" || net === null) return false;
    const n = net as Record<string, unknown>;
    return (
      typeof n.id === "string" &&
      typeof n.front_agent === "string" &&
      typeof n.definition_url === "string"
    );
  });

  checks.push({
    id: "networks",
    label: "Agent Networks Definition",
    status:
      validNetworks.length > 0
        ? "pass"
        : networks.length > 0
        ? "warn"
        : "fail",
    message:
      validNetworks.length > 0
        ? `${validNetworks.length} valid network(s) with id, front_agent, and definition_url.`
        : networks.length > 0
        ? "networks[] found, but one or more entries are missing id, front_agent, or definition_url."
        : "No networks[] array declared in manifest.",
    weight: 20,
  });

  const peerPolicy =
    typeof manifest.peer_policy === "object" && manifest.peer_policy !== null
      ? (manifest.peer_policy as Record<string, unknown>)
      : null;

  const mode = typeof peerPolicy?.mode === "string" ? peerPolicy.mode : "unspecified";
  const allowedPeers = Array.isArray(peerPolicy?.allowed_peers)
    ? peerPolicy.allowed_peers
    : [];

  checks.push({
    id: "peer-policy",
    label: "Peer Policy & Trust Boundary",
    status:
      mode === "consent-required" || mode === "closed"
        ? "pass"
        : mode === "open"
        ? "warn"
        : "fail",
    message:
      mode === "consent-required"
        ? "Explicit visitor consent required for cross-site peer calls."
        : mode === "closed"
        ? "Closed peer policy (blocks external peer calls by default)."
        : mode === "open"
        ? "Open peer policy allows any origin — consider consent-required for stronger privacy."
        : "Missing peer_policy.mode (recommended: consent-required or closed).",
    weight: 15,
  });

  const hasInference =
    typeof manifest.inference === "object" && manifest.inference !== null;
  checks.push({
    id: "byok-inference",
    label: "BYOK / Inference Transparency",
    status: hasInference ? "pass" : "warn",
    message: hasInference
      ? "Inference control metadata declared for visitor transparency."
      : "Consider adding inference metadata describing BYOK / key handling.",
    weight: 10,
  });

  const corsHeader = options.corsHeader ?? null;
  const corsReady = corsHeader === "*" || (typeof corsHeader === "string" && corsHeader.length > 0);
  checks.push({
    id: "cors-header",
    label: "Cross-Origin Discovery (CORS)",
    status: corsReady ? "pass" : "warn",
    message: corsReady
      ? `CORS enabled (Access-Control-Allow-Origin: ${corsHeader}).`
      : "Could not verify wildcard CORS header. Set Access-Control-Allow-Origin: * for cross-site agent discovery.",
    weight: 10,
  });

  const totalWeight = checks.reduce((sum, c) => sum + c.weight, 0);
  const earnedWeight = checks.reduce((sum, c) => {
    if (c.status === "pass") return sum + c.weight;
    if (c.status === "warn") return sum + c.weight * 0.5;
    return sum;
  }, 0);

  const score = Math.round((earnedWeight / totalWeight) * 100);
  const hasFail = checks.some((c) => c.status === "fail" && c.id !== "peer-policy");
  const valid = !hasFail && validNetworks.length > 0;

  const grade: ManifestValidationReport["grade"] =
    score >= 90 ? "A" : score >= 80 ? "B" : score >= 70 ? "C" : score >= 55 ? "D" : "F";

  const summary = valid
    ? `Conforming WWAW manifest (${score}/100, Grade ${grade}). Ready for browser discovery.`
    : `Needs attention (${score}/100, Grade ${grade}). Fix failing checks for full WWAW conformance.`;

  return {
    valid,
    score,
    grade,
    summary,
    checks,
    detectedNetworks: validNetworks.length,
    peerPolicyMode: mode,
    allowedPeersCount: allowedPeers.length,
    corsReady,
    checkedAt: new Date().toISOString(),
  };
}
