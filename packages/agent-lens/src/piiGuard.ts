export interface BlockedField {
  key: string;
  reason: "blocked_by_peer_policy" | "unconsented_pii" | "not_selected_by_user";
  severity: "high" | "medium" | "low";
  detectedPattern?: string;
}

export interface PayloadBoundaryReport {
  shared: Record<string, string>;
  blocked: BlockedField[];
  piiDetectedCount: number;
  safeToDispatch: boolean;
}

const PII_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: "email", regex: /email|e-mail/i },
  { name: "phone", regex: /phone|mobile|tel|whatsapp/i },
  { name: "government_id", regex: /ssn|aadhaar|pan|passport|national_?id/i },
  { name: "financial", regex: /bank|account|iban|card|upi|income/i },
  { name: "exact_address", regex: /exact_?address|street_?address|home_?address|apt|apartment/i },
  { name: "identity", regex: /full_?name|legal_?name|dob|birth|password/i },
];

const VALUE_PII_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: "email_value", regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/ },
  { name: "phone_value", regex: /(?:\+?\d{1,3}[\s-]?)?\d{10}\b/ },
];

export function detectPiiField(key: string, value: string): string | null {
  for (const rule of PII_PATTERNS) {
    if (rule.regex.test(key)) return rule.name;
  }
  for (const rule of VALUE_PII_PATTERNS) {
    if (rule.regex.test(value)) return rule.name;
  }
  return null;
}

export function auditPayloadBoundary(
  payload: Record<string, string>,
  approvedKeys: string[],
  rejectedByPolicy: string[] = []
): PayloadBoundaryReport {
  const approvedSet = new Set(approvedKeys);
  const rejectedSet = new Set(rejectedByPolicy);

  const shared: Record<string, string> = {};
  const blocked: BlockedField[] = [];
  let piiDetectedCount = 0;

  for (const [key, rawValue] of Object.entries(payload)) {
    const value = String(rawValue ?? "").trim();
    if (!value) continue;

    const piiMatch = detectPiiField(key, value);
    if (piiMatch) piiDetectedCount += 1;

    if (rejectedSet.has(key)) {
      blocked.push({
        key,
        reason: "blocked_by_peer_policy",
        severity: "high",
        detectedPattern: piiMatch ?? undefined,
      });
      continue;
    }

    if (!approvedSet.has(key)) {
      blocked.push({
        key,
        reason: piiMatch ? "unconsented_pii" : "not_selected_by_user",
        severity: piiMatch ? "high" : "low",
        detectedPattern: piiMatch ?? undefined,
      });
      continue;
    }

    shared[key] = value;
  }

  return {
    shared,
    blocked,
    piiDetectedCount,
    safeToDispatch: true,
  };
}
