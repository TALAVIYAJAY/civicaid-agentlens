import { Navbar } from "@/components/Navbar";
import { BookOpen, ExternalLink } from "lucide-react";

const ENDPOINTS = [
  { path: "/agent-manifest.json", desc: "CivicAid Hub conforming WWAW manifest" },
  { path: "/links.json", desc: "Named peer-link mappings for cross-site discovery" },
  { path: "/runtime.js", desc: "Standalone ES-module browser runtime" },
  { path: "/networks/civicaid-hub.json", desc: "Hub coordinator multi-agent network definition" },
  { path: "/peers/housing/agent-manifest.json", desc: "Housing Help peer manifest" },
  { path: "/peers/legal/agent-manifest.json", desc: "Legal Aid peer manifest" },
  { path: "/peers/relief/agent-manifest.json", desc: "Food & Relief peer manifest" },
];

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800 border border-teal-200">
            <BookOpen className="h-3.5 w-3.5" />
            WWAW MVP Spec Compliance
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Spec Endpoints &amp; Reusing <span className="text-teal-700">@wwaw/agent-lens</span>
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Every manifest, network definition, and browser runtime file below is served
            with <code className="rounded bg-slate-100 px-1">Access-Control-Allow-Origin: *</code>{" "}
            so any peer agent or judge can fetch and inspect it directly from a browser.
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-bold text-slate-900">
            Publicly Accessible Spec Files
          </h2>
          <div className="space-y-2">
            {ENDPOINTS.map((ep) => (
              <a
                key={ep.path}
                href={ep.path}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs transition hover:border-teal-300 hover:bg-teal-50/50"
              >
                <div>
                  <div className="font-mono font-bold text-teal-800">{ep.path}</div>
                  <div className="mt-0.5 text-slate-600">{ep.desc}</div>
                </div>
                <ExternalLink className="h-4 w-4 text-slate-400" />
              </a>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-2 text-base font-bold text-slate-900">
            Reuse @wwaw/agent-lens in Your Own Project (MIT)
          </h2>
          <p className="mb-3 text-xs text-slate-600">
            Located in <code className="rounded bg-slate-100 px-1">packages/agent-lens/</code> with zero external dependencies.
          </p>
          <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-xs text-emerald-300">
{`import { validateAgentManifest, auditPayloadBoundary } from "@wwaw/agent-lens";

const report = validateAgentManifest(manifestJson, { corsHeader: "*" });
console.log(report.score, report.grade, report.checks);

const boundary = auditPayloadBoundary(
  { city_area: "Bengaluru South", email: "user@example.com" },
  ["city_area"],
  ["ssn"]
);`}
          </pre>
        </section>
      </main>
    </div>
  );
}
