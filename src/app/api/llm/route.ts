import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 30;

// Best-effort in-memory per-IP rate limiter for serverless warm instances
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX = 30;
const buckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = buckets.get(ip);
  if (!entry || now > entry.resetAt) {
    buckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count += 1;
  return true;
}

export async function GET() {
  return NextResponse.json({
    hostedGeminiAvailable: Boolean(process.env.GEMINI_API_KEY?.trim()),
    defaultModel: process.env.GEMINI_MODEL || "gemini-3.1-flash-lite",
    rateLimitPerHour: RATE_LIMIT_MAX,
  });
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "HOSTED_KEY_NOT_CONFIGURED", fallback: true },
      { status: 503 }
    );
  }

  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0].trim() : "local";
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { error: "Rate limit reached for hosted demo key (30 req/hr). Use your own key in BYOK settings or Demo Mode.", fallback: true },
      { status: 429 }
    );
  }

  let body: { systemPrompt?: string; userPrompt?: string; model?: string; jsonMode?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const userPrompt = String(body.userPrompt ?? "").slice(0, 6000).trim();
  const systemPrompt = String(body.systemPrompt ?? "").slice(0, 2000).trim();
  if (!userPrompt) {
    return NextResponse.json({ error: "userPrompt is required" }, { status: 400 });
  }

  const model = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: systemPrompt
          ? { parts: [{ text: systemPrompt }] }
          : undefined,
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 500,
          ...(body.jsonMode !== false ? { responseMimeType: "application/json" } : {}),
          ...(model.includes("gemini-3")
            ? { thinkingConfig: { thinkingLevel: "minimal" } }
            : {}),
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { error: `Gemini upstream error (${res.status})`, details: errText.slice(0, 300), fallback: true },
        { status: 502 }
      );
    }

    const data = await res.json();
    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text ?? "")
        .join("")
        .trim() ?? "";

    if (!text) {
      return NextResponse.json(
        { error: "Empty model response", fallback: true },
        { status: 502 }
      );
    }

    return NextResponse.json({ text, provider: `hosted-gemini (${model})` });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return NextResponse.json(
      {
        error: isTimeout ? "Gemini request timed out (12s)" : "Failed to reach Gemini API",
        fallback: true,
      },
      { status: isTimeout ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
