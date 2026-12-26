import type { InferenceConfig } from "@/types/wwaw";

const INFERENCE_KEY = "civicaid_inference_config_v1";

export const DEFAULT_INFERENCE_CONFIG: InferenceConfig = {
  mode: "hosted-gemini",
  apiKey: "",
  model: "gemini-3.1-flash-lite",
  baseUrl: "",
};

export function loadInferenceConfig(): InferenceConfig {
  if (typeof window === "undefined") return DEFAULT_INFERENCE_CONFIG;
  try {
    const raw = window.localStorage.getItem(INFERENCE_KEY);
    if (!raw) return DEFAULT_INFERENCE_CONFIG;
    const parsed = JSON.parse(raw) as Partial<InferenceConfig>;
    return {
      mode: parsed.mode ?? "hosted-gemini",
      apiKey: parsed.apiKey ?? "",
      model: parsed.model ?? "gemini-3.1-flash-lite",
      baseUrl: parsed.baseUrl ?? "",
    };
  } catch {
    return DEFAULT_INFERENCE_CONFIG;
  }
}

export function saveInferenceConfig(config: InferenceConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(INFERENCE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}
