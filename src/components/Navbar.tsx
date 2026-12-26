"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { KeyRound, ShieldCheck, Radar, Network, BookOpen } from "lucide-react";
import type { InferenceConfig } from "@/types/wwaw";

interface NavbarProps {
  inferenceConfig?: InferenceConfig;
  onOpenByok?: () => void;
}

const MODE_LABELS: Record<string, string> = {
  "hosted-gemini": "Hosted Gemini",
  "byok-gemini": "BYOK Gemini",
  "byok-otari": "BYOK Otari",
  "byok-openai": "BYOK OpenAI",
  "demo-offline": "Demo Mode",
};

export function Navbar({ inferenceConfig, onOpenByok }: NavbarProps) {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "CivicAid Hub", icon: ShieldCheck },
    { href: "/agentlens", label: "AgentLens", icon: Radar },
    { href: "/peers", label: "Peer Sites", icon: Network },
    { href: "/docs", label: "Spec & Reuse", icon: BookOpen },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-slate-900">
                CivicAid <span className="text-teal-700">+ AgentLens</span>
              </div>
              <div className="text-[11px] font-medium text-slate-500">
                Open Agentic Web · WWAW MVP
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? "bg-teal-50 text-teal-800"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {onOpenByok && inferenceConfig && (
            <button
              onClick={onOpenByok}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
            >
              <KeyRound className="h-3.5 w-3.5 text-teal-700" />
              <span>{MODE_LABELS[inferenceConfig.mode] || "Model Settings"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile nav */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-100 px-3 py-1.5 md:hidden">
        {navItems.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                active ? "bg-teal-50 text-teal-800" : "text-slate-600"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
