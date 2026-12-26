import type { InferenceConfig, PeerId, SupportedLanguage } from "@/types/wwaw";

export interface LlmResult {
  text: string;
  providerUsed: string;
}

export const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  en: "English",
  hi: "Hindi (हिन्दी)",
  gu: "Gujarati (ગુજરાતી)",
  kn: "Kannada (ಕನ್ನಡ)",
};

function buildDemoPeerResponse(
  peerId: PeerId,
  situation: string,
  sharedFields: Record<string, string>,
  language: SupportedLanguage,
  upstreamSignal?: string
): string {
  const area = sharedFields.city_area || "your area";
  const household = sharedFields.household_size || "your household";
  const urgency = sharedFields.urgency_level || "urgent";
  const langNote = language !== "en" ? ` [${LANGUAGE_LABELS[language]} offline demo]` : "";

  if (peerId === "legal_aid") {
    const notice = sharedFields.notice_type || "written notice";
    return JSON.stringify({
      headline: `Tenant rights & ${notice} response checklist${langNote}`,
      summary: `Plain-language guidance (not formal legal representation): written notices carry strict response windows. Do not ignore deadlines or move out solely based on a verbal demand.`,
      actionItems: [
        "Photograph and timestamp every page of the notice, envelopes, texts, and emails with the landlord.",
        "Check whether the notice matches local statutory notice-period rules before signing any agreement.",
        "Contact your regional free legal aid clinic intake line for a rapid tenant-rights review.",
        "Keep written logs of every rent payment attempt, repair request, or communication.",
      ],
      handoffSignal: `EVICTION_RISK:HIGH|NOTICE:${notice.slice(0, 32)}|PRIORITY:RAPID_RENT_DIVERSION`,
    });
  }

  if (peerId === "housing_help") {
    const signalPrefix = upstreamSignal
      ? `Prioritized via Legal Aid signal (${upstreamSignal}): `
      : "";
    return JSON.stringify({
      headline: `Emergency housing & rental relief options for ${area}${langNote}`,
      summary: `${signalPrefix}Based on ${urgency} urgency for ${household} (${situation.slice(0, 70)}...), prioritize emergency rental assistance funds and rapid eviction-diversion hotlines before moving out.`,
      actionItems: [
        "Call 2-1-1 or your city's emergency rental relief desk today and ask for the rapid diversion program.",
        "Gather proof of residency (utility bill or lease copy), ID, and any written rent notice — never share SSN over unverified links.",
        "Request a written hardship payment plan with your landlord to pause immediate escalation while aid is processed.",
        "Save backup short-term shelter hotline numbers for same-day placement if needed.",
      ],
    });
  }

  const dietary = sharedFields.dietary_needs || "standard";
  return JSON.stringify({
    headline: `Immediate food relief & benefit screening for ${area}${langNote}`,
    summary: `For ${household} with ${dietary} preferences, combine same-day community pantry access with fast-track monthly food/utility hardship benefits.`,
    actionItems: [
      "Visit the nearest open community pantry or kitchen in your area today (most require zero income paperwork for first visit).",
      "Ask about emergency 30-day nutrition or ration hardship vouchers for your household size.",
      "Apply for local utility bill relief programs to free up immediate cash for rent and essentials.",
      "Request a weekly pickup slot so your household has predictable groceries for the next month.",
    ],
  });
}

async function callDirectGemini(
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  jsonMode = true
): Promise<LlmResult> {
  const targetModel = model || "gemini-3.1-flash-lite";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    targetModel
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14000);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 500,
          ...(jsonMode ? { responseMimeType: "application/json" } : {}),
          ...(targetModel.includes("gemini-3")
            ? { thinkingConfig: { thinkingLevel: "minimal" } }
            : {}),
        },
      }),
    });

    if (!res.ok) throw new Error(`Direct Gemini error (${res.status})`);
    const data = await res.json();
    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text ?? "")
        .join("")
        .trim() ?? "";
    if (!text) throw new Error("Empty Gemini response");
    return { text, providerUsed: `byok-gemini (${targetModel})` };
  } finally {
    clearTimeout(timeout);
  }
}

async function callOpenAiCompatible(
  apiKey: string,
  baseUrl: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  label: string
): Promise<LlmResult> {
  const url = `${baseUrl.replace(/\/$/, "")}/chat/completions`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      max_tokens: 700,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!res.ok) throw new Error(`${label} error (${res.status})`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content?.trim() ?? "";
  if (!text) throw new Error(`Empty ${label} response`);
  return { text, providerUsed: `${label} (${model})` };
}

async function invokeConfiguredLlm(
  systemPrompt: string,
  userPrompt: string,
  config: InferenceConfig,
  jsonMode = true
): Promise<LlmResult | null> {
  try {
    if (config.mode === "hosted-gemini") {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 14000);
      try {
        const res = await fetch("/api/llm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ systemPrompt, userPrompt, jsonMode }),
        });
        if (res.ok) {
          const data = await res.json();
          return { text: data.text, providerUsed: data.provider || "hosted-gemini" };
        }
      } finally {
        clearTimeout(timeout);
      }
    } else if (config.mode === "byok-gemini" && config.apiKey.trim()) {
      return await callDirectGemini(
        config.apiKey.trim(),
        config.model || "gemini-3.1-flash-lite",
        systemPrompt,
        userPrompt,
        jsonMode
      );
    } else if (config.mode === "byok-otari" && config.apiKey.trim()) {
      return await callOpenAiCompatible(
        config.apiKey.trim(),
        config.baseUrl?.trim() || "https://api.otari.ai/v1",
        config.model || "auto",
        systemPrompt,
        userPrompt,
        "byok-otari"
      );
    } else if (config.mode === "byok-openai" && config.apiKey.trim()) {
      return await callOpenAiCompatible(
        config.apiKey.trim(),
        config.baseUrl?.trim() || "https://api.openai.com/v1",
        config.model || "gpt-4o-mini",
        systemPrompt,
        userPrompt,
        "byok-openai"
      );
    }
  } catch {
    return null;
  }
  return null;
}

export async function runPeerInference(params: {
  peerId: PeerId;
  peerRole: string;
  peerInstructions: string;
  situation: string;
  sharedFields: Record<string, string>;
  config: InferenceConfig;
  language?: SupportedLanguage;
  upstreamSignal?: string;
}): Promise<{
  headline: string;
  summary: string;
  actionItems: string[];
  providerUsed: string;
  handoffSignal?: string;
}> {
  const {
    peerId,
    peerRole,
    peerInstructions,
    situation,
    sharedFields,
    config,
    language = "en",
    upstreamSignal,
  } = params;

  const langInstruction =
    language === "en"
      ? "Write all text in clear, simple English."
      : `Write headline, summary, and actionItems in ${LANGUAGE_LABELS[language]} (keep JSON keys in English).`;

  const handoffInstruction =
    peerId === "legal_aid"
      ? `Also include a short machine-readable field "handoffSignal" (no PII!) summarizing eviction risk & priority for the Housing peer, e.g. "EVICTION_RISK:HIGH|PRIORITY:RAPID_DIVERSION".`
      : "";

  const systemPrompt = [
    `You are "${peerRole}" operating as an independent Open Agentic Web peer agent.`,
    peerInstructions,
    langInstruction,
    handoffInstruction,
    `Respond ONLY with valid JSON matching: {"headline": string, "summary": string, "actionItems": string[] (3-4 concise items)${
      peerId === "legal_aid" ? ', "handoffSignal": string' : ""
    }}.`,
    `Do not include markdown code fences. Never ask for SSN, passwords, or bank numbers.`,
  ].join("\n");

  const userPrompt = [
    `Resident situation: ${situation}`,
    `Consented context fields shared by visitor: ${JSON.stringify(sharedFields)}`,
    upstreamSignal
      ? `Sanitized upstream signal from Legal Aid peer: ${upstreamSignal}`
      : "",
    `Generate practical, compassionate, immediate guidance.`,
  ]
    .filter(Boolean)
    .join("\n");

  const result = await invokeConfiguredLlm(systemPrompt, userPrompt, config, true);
  const rawText =
    result?.text ??
    buildDemoPeerResponse(peerId, situation, sharedFields, language, upstreamSignal);
  const providerUsed = result?.providerUsed ?? "demo-offline (fallback)";

  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
    const parsed = JSON.parse(cleaned) as {
      headline?: string;
      summary?: string;
      actionItems?: string[];
      handoffSignal?: string;
    };
    return {
      headline: parsed.headline || `${peerRole} guidance`,
      summary: parsed.summary || rawText.slice(0, 260),
      actionItems:
        Array.isArray(parsed.actionItems) && parsed.actionItems.length > 0
          ? parsed.actionItems.slice(0, 5)
          : ["Review the recommended steps above and confirm local clinic hours."],
      providerUsed,
      handoffSignal:
        parsed.handoffSignal ||
        (peerId === "legal_aid"
          ? "EVICTION_RISK:MODERATE|PRIORITY:VERIFY_NOTICE_TIMELINE"
          : undefined),
    };
  } catch {
    return {
      headline: `${peerRole} guidance`,
      summary: rawText.slice(0, 320),
      actionItems: [
        "Document any written notices or receipts before taking next steps.",
        "Contact the relevant local public-service hotline with your consented details only.",
      ],
      providerUsed,
      handoffSignal:
        peerId === "legal_aid"
          ? "EVICTION_RISK:MODERATE|PRIORITY:VERIFY_NOTICE_TIMELINE"
          : undefined,
    };
  }
}

export function routeFollowUpPeers(question: string, available: PeerId[]): PeerId[] {
  const q = question.toLowerCase();
  const matched: PeerId[] = [];
  if (/(rent|evict|housing|shelter|apartment|landlord|stay|deposit|home)/.test(q)) {
    matched.push("housing_help");
  }
  if (/(legal|notice|rights|court|lawyer|clinic|lease|law|document|deadline)/.test(q)) {
    matched.push("legal_aid");
  }
  if (/(food|meal|pantry|grocery|groceries|ration|snap|utility|bill|eat|diet)/.test(q)) {
    matched.push("food_relief");
  }
  const filtered = matched.filter((p) => available.includes(p));
  return filtered.length > 0 ? filtered : available;
}

export async function runFollowUpInference(params: {
  question: string;
  routedPeers: PeerId[];
  planSummary: string;
  language: SupportedLanguage;
  config: InferenceConfig;
}): Promise<{ answer: string; providerUsed: string }> {
  const { question, routedPeers, planSummary, language, config } = params;
  const systemPrompt = [
    `You are the CivicAid Coordinator Agent responding to a follow-up question from the resident.`,
    `Relevant peer networks re-consulted: ${routedPeers.join(", ")}.`,
    language === "en"
      ? "Respond in concise, actionable English (3-5 short bullet points max)."
      : `Respond in concise, actionable ${LANGUAGE_LABELS[language]} (3-5 short bullet points max).`,
    `Never ask for SSN, bank accounts, or passwords.`,
  ].join("\n");

  const userPrompt = [
    `Previous action plan summary:\n${planSummary.slice(0, 1800)}`,
    `Follow-up question: ${question}`,
  ].join("\n");

  const result = await invokeConfiguredLlm(systemPrompt, userPrompt, config, false);
  if (result?.text) {
    return { answer: result.text, providerUsed: result.providerUsed };
  }

  return {
    answer: `Based on re-consulting ${routedPeers.join(", ")} (offline mode):\n• Prioritize your earliest deadline first and keep photos/copies of every written notice.\n• Bring only basic residency proof (utility bill or lease copy) — never share SSN over unverified links.\n• Ask intake staff specifically about same-week emergency funds and rapid clinic slots.`,
    providerUsed: "demo-offline (fallback)",
  };
}
