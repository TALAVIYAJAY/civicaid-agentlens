import { Navbar } from "@/components/Navbar";
import { ExternalLink } from "lucide-react";

const ENDPOINTS = [
  { path: "/agent-manifest.json", desc: "Hub manifest" },
  { path: "/links.json", desc: "Peer-link registry" },
  { path: "/runtime.js", desc: "Browser ES-module runtime" },
  { path: "/networks/civicaid-hub.json", desc: "Hub network definition" },
  { path: "/peers/housing/agent-manifest.json", desc: "Housing peer manifest" },
  { path: "/peers/legal/agent-manifest.json", desc: "Legal Aid peer manifest" },
  { path: "/peers/relief/agent-manifest.json", desc: "Food Relief peer manifest" },
];

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 space-y-5">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Spec &amp; Reuse
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Public CORS-enabled endpoints and the reusable{" "}
            <code className="rounded bg-slate-200/70 px-1 text-xs">@wwaw/agent-lens</code>{" "}
            validator package (MIT).
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-slate-900">Public Endpoints</h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ENDPOINTS.map((ep) => (
              <a
                key={ep.path}
                href={ep.path}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs transition hover:border-teal-300 hover:bg-teal-50/50"
              >
                <div>
                  <div className="font-mono font-semibold text-teal-800">{ep.path}</div>
                  <div className="text-[11px] text-slate-500">{ep.desc}</div>
                </div>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </a>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-2 text-sm font-bold text-slate-900">
            Use @wwaw/agent-lens (Zero Dependencies)
          </h2>
          <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-[11px] text-emerald-300">
{`import { validateAgentManifest, auditPayloadBoundary } from "@wwaw/agent-lens";

const report = validateAgentManifest(manifestJson, { corsHeader: "*" });
const result = auditPayloadBoundary(payload, ["city_area"], ["ssn"]);`}
          </pre>
        </section>
      </main>
    </div>
  );
}
