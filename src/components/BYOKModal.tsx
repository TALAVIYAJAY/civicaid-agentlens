"use client";

import { useState, useEffect } from "react";
import { X, KeyRound, Lock, Sparkles, CheckCircle2 } from "lucide-react";
import type { InferenceConfig, InferenceMode } from "@/types/wwaw";

interface BYOKModalProps {
  open: boolean;
  config: InferenceConfig;
  onClose: () => void;
  onSave: (next: InferenceConfig) => void;
}

const PROVIDERS: Array<{
  mode: InferenceMode;
  title: string;
  desc: string;
  needsKey: boolean;
  defaultModel: string;
  defaultBaseUrl?: string;
}> = [
  {
    mode: "hosted-gemini",
    title: "Hosted Free Gemini Demo (Default)",
    desc: "Uses the server-side rate-limited Gemini proxy with automatic offline fallback. Zero key needed.",
    needsKey: false,
    defaultModel: "gemini-3.1-flash-lite",
  },
  {
    mode: "byok-gemini",
    title: "BYOK — Google Gemini",
    desc: "Calls Gemini directly from your browser. Key stays in localStorage only.",
    needsKey: true,
    defaultModel: "gemini-3.1-flash-lite",
  },
  {
    mode: "byok-otari",
    title: "BYOK — Mozilla Otari",
    desc: "Open-source LLM router compatible with the Open Agentic Web Challenge credits.",
    needsKey: true,
    defaultModel: "auto",
    defaultBaseUrl: "https://api.otari.ai/v1",
  },
  {
    mode: "byok-openai",
    title: "BYOK — OpenAI / Compatible",
    desc: "OpenAI, OpenRouter, Groq, or any OpenAI-compatible endpoint directly from the browser.",
    needsKey: true,
    defaultModel: "gpt-4o-mini",
    defaultBaseUrl: "https://api.openai.com/v1",
  },
  {
    mode: "demo-offline",
    title: "Offline Guided Simulator",
    desc: "Deterministic multi-agent responses — great for testing consent gates & AgentLens with zero network AI calls.",
    needsKey: false,
    defaultModel: "simulator",
  },
];

export function BYOKModal({ open, config, onClose, onSave }: BYOKModalProps) {
  const [draft, setDraft] = useState<InferenceConfig>(config);
  const [hostedAvailable, setHostedAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    setDraft(config);
  }, [config, open]);

  useEffect(() => {
    if (!open) return;
    fetch("/api/llm")
      .then((r) => r.json())
      .then((d) => setHostedAvailable(Boolean(d.hostedGeminiAvailable)))
      .catch(() => setHostedAvailable(false));
  }, [open]);

  if (!open) return null;

  const selectedMeta = PROVIDERS.find((p) => p.mode === draft.mode) ?? PROVIDERS[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-teal-700" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Inference &amp; BYOK Settings
              </h2>
              <p className="text-xs text-slate-500">
                You control which LLM runs your agents inside the browser.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-4 overflow-y-auto px-6 py-5">
          <div className="space-y-2">
            {PROVIDERS.map((p) => {
              const active = draft.mode === p.mode;
              return (
                <button
                  key={p.mode}
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      mode: p.mode,
                      model: p.defaultModel,
                      baseUrl: p.defaultBaseUrl ?? "",
                    })
                  }
                  className={`flex w-full items-start justify-between rounded-xl border p-3.5 text-left transition ${
                    active
                      ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-600"
                      : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <div className="pr-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      {p.mode === "hosted-gemini" && <Sparkles className="h-3.5 w-3.5 text-teal-700" />}
                      {p.title}
                      {p.mode === "hosted-gemini" && hostedAvailable !== null && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            hostedAvailable
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {hostedAvailable ? "Live Key Active" : "Auto-Fallback"}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{p.desc}</p>
                  </div>
                  {active && <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />}
                </button>
              );
            })}
          </div>

          {selectedMeta.needsKey && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  API Key (stored only in your browser localStorage)
                </label>
                <input
                  type="password"
                  value={draft.apiKey}
                  onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                  placeholder="Paste your key here..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Model
                  </label>
                  <input
                    type="text"
                    value={draft.model}
                    onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                {draft.mode !== "byok-gemini" && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Base URL
                    </label>
                    <input
                      type="text"
                      value={draft.baseUrl || ""}
                      onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex items-start gap-2 rounded-lg bg-slate-100 p-3 text-xs text-slate-600">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
            <p>
              <strong>Privacy promise:</strong> CivicAid has no database and never stores
              your API key or personal situation on a server. BYOK requests go straight from
              your browser to the provider you select.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-4">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
