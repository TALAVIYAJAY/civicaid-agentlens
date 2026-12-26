import type { InferenceConfig, PeerId } from "@/types/wwaw";

export interface LlmResult {
  text: string;
  providerUsed: string;
}

function buildDemoPeerResponse(
  peerId: PeerId,
  situation: string,
  sharedFields: Record<string, string>
): string {
  const area = sharedFields.city_area || "your area";
  const household = sharedFields.household_size || "your household";
  const urgency = sharedFields.urgency_level || "urgent";

  if (peerId === "housing_help") {
    return JSON.stringify({
      headline: `Emergency housing & rental relief options for ${area}`,
      summary: `Based on ${urgency} urgency for ${household} (${situation.slice(0, 80)}...), prioritize emergency rental assistance funds and local eviction-prevention hotlines before moving out.`,
      actionItems: [
        "Call 2-1-1 or your city's emergency rental relief desk today and ask for the rapid diversion program.",
        "Gather proof of residency (utility bill or lease copy), ID, and any written rent notice — never share SSN over unverified links.",
        "Request a written hardship payment plan with your landlord to pause immediate escalation while aid is processed.",
        "Save backup short-term shelter hotline numbers for same-day placement if needed.",
      ],
    });
  }

  if (peerId === "legal_aid") {
    const notice = sharedFields.notice_type || "written notice";
    return JSON.stringify({
      headline: `Tenant rights & ${notice} response checklist`,
      summary: `Plain-language guidance (not formal legal representation): written notices carry strict response windows. Do not ignore deadlines or move out solely based on a verbal demand.`,
      actionItems: [
        "Photograph and timestamp every page of the notice, envelopes, texts, and emails with the landlord.",
        "Check whether the notice matches local statutory notice-period rules before signing any agreement.",
        "Contact your regional free legal aid clinic intake line for a rapid tenant-rights review.",
        "Keep written logs of every rent payment attempt, repair request, or communication.",
      ],
    });
  }

  const dietary = sharedFields.dietary_needs || "standard";
  return JSON.stringify({
    headline: `Immediate food relief & benefit screening for ${area}`,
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
  userPrompt: string
): Promise<LlmResult> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model || "gemini-3.1-flash-lite"
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: { temperature: 0.35, maxOutputTokens: 700 },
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
  return { text, providerUsed: `byok-gemini (${model || "gemini-3.1-flash-lite"})` };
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

export async function runPeerInference(params: {
  peerId: PeerId;
  peerRole: string;
  peerInstructions: string;
  situation: string;
  sharedFields: Record<string, string>;
  config: InferenceConfig;
}): Promise<{
  headline: string;
  summary: string;
  actionItems: string[];
  providerUsed: string;
}> {
  const { peerId, peerRole, peerInstructions, situation, sharedFields, config } = params;

  const systemPrompt = [
    `You are "${peerRole}" operating as an independent Open Agentic Web peer agent.`,
    peerInstructions,
    `Respond ONLY with valid JSON matching: {"headline": string, "summary": string, "actionItems": string[] (3-4 concise items)}.`,
    `Do not include markdown code fences. Never ask for SSN, passwords, or bank numbers.`,
  ].join("\n");

  const userPrompt = [
    `Resident situation: ${situation}`,
    `Consented context fields shared by visitor: ${JSON.stringify(sharedFields)}`,
    `Generate practical, compassionate, immediate guidance.`,
  ].join("\n");

  let result: LlmResult | null = null;

  try {
    if (config.mode === "hosted-gemini") {
      const res = await fetch("/api/llm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ systemPrompt, userPrompt }),
      });
      if (res.ok) {
        const data = await res.json();
        result = { text: data.text, providerUsed: data.provider || "hosted-gemini" };
      }
    } else if (config.mode === "byok-gemini" && config.apiKey.trim()) {
      result = await callDirectGemini(
        config.apiKey.trim(),
        config.model || "gemini-3.1-flash-lite",
        systemPrompt,
        userPrompt
      );
    } else if (config.mode === "byok-otari" && config.apiKey.trim()) {
      result = await callOpenAiCompatible(
        config.apiKey.trim(),
        config.baseUrl?.trim() || "https://api.otari.ai/v1",
        config.model || "auto",
        systemPrompt,
        userPrompt,
        "byok-otari"
      );
    } else if (config.mode === "byok-openai" && config.apiKey.trim()) {
      result = await callOpenAiCompatible(
        config.apiKey.trim(),
        config.baseUrl?.trim() || "https://api.openai.com/v1",
        config.model || "gpt-4o-mini",
        systemPrompt,
        userPrompt,
        "byok-openai"
      );
    }
  } catch {
    result = null;
  }

  const rawText =
    result?.text ?? buildDemoPeerResponse(peerId, situation, sharedFields);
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
    };
    return {
      headline: parsed.headline || `${peerRole} guidance`,
      summary: parsed.summary || rawText.slice(0, 260),
      actionItems:
        Array.isArray(parsed.actionItems) && parsed.actionItems.length > 0
          ? parsed.actionItems.slice(0, 5)
          : ["Review the recommended steps above and confirm local clinic hours."],
      providerUsed,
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
    };
  }
}
