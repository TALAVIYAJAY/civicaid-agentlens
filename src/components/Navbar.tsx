"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { KeyRound, ShieldCheck } from "lucide-react";
import type { InferenceConfig } from "@/types/wwaw";

interface NavbarProps {
  inferenceConfig?: InferenceConfig;
  onOpenByok?: () => void;
}

const MODE_LABELS: Record<string, string> = {
  "hosted-gemini": "AI Settings",
  "byok-gemini": "Google Gemini",
  "byok-otari": "Mozilla Otari",
  "byok-openai": "OpenAI",
  "demo-offline": "Guided Mode",
};

const NAV_ITEMS = [
  { href: "/", label: "Hub" },
  { href: "/agentlens", label: "AgentLens" },
  { href: "/peers", label: "Peers" },
  { href: "/docs", label: "Docs" },
];

export function Navbar({ inferenceConfig, onOpenByok }: NavbarProps) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <span className="text-sm font-bold tracking-tight text-slate-900">
              CivicAid
            </span>
          </Link>

          <nav className="flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-teal-50 text-teal-800"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {onOpenByok && inferenceConfig && (
          <button
            type="button"
            onClick={onOpenByok}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:text-teal-800"
          >
            <KeyRound className="h-3.5 w-3.5 text-teal-700" />
            <span className="hidden sm:inline">
              {MODE_LABELS[inferenceConfig.mode] || "AI Settings"}
            </span>
          </button>
        )}
      </div>
    </header>
  );
}
