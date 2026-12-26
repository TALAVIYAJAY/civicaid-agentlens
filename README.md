# CivicAid + AgentLens

> **Live Demo:** https://civicaid-agentlens-six.vercel.app  
> **Reusable Package:** `packages/agent-lens/` (`@wwaw/agent-lens`, MIT)

A privacy-first federated **Open Agentic Web** site (**CivicAid**) paired with a full **WWAW Developer Studio & PII Boundary Guard** (**AgentLens**), built for the **Open Agentic Web Challenge** (WWAW MVP Spec `0.1.0-mvp`).

## What Makes It Stand Out

1. **Live Animated Agent Mesh Topology (`/`):** Real-time SVG graph (`Browser → CivicAid Hub → Consent Gate → Legal Aid → Housing Help / Food Relief`) showing active pulses, PII blocks, and chained handoffs.
2. **True 2-Stage Peer-to-Peer Chained Handoff:** *Legal Aid* classifies notice risk first and passes a **sanitized, zero-PII signal** directly into *Housing Help* to prioritize eviction-diversion programs.
3. **Explicit Consent Gate & Zero Server Database:** No login wall and no central DB. High-risk fields (`ssn`, `exact_street_address`) are hard-blocked by `peer_policy`; sensitive PII (`email`, `phone`) is redacted by default.
4. **Multilingual Citizen Support:** English, Hindi (हिन्दी), Gujarati (ગુજરાતી), and Kannada (ಕನ್ನಡ) responses across all peer agents.
5. **Follow-Up Routing & Exports:** Multi-turn follow-up Q&A dynamically routed to relevant peer(s), plus one-click **Action Plan (`.md`)** and **Consent Audit Receipt (`.json`)** exports.
6. **AgentLens Developer Studio (`/agentlens`):**
   - **Inspector & PII Guard:** Validate *any* WWAW site URL or raw JSON (spec score, grade, CORS audit, `peer_policy`) + interactive PII boundary tester.
   - **Visual Manifest Builder:** Build and download a Grade-A `agent-manifest.json`.
   - **SVG README Compliance Badge Generator:** Generate an embeddable compliance badge for any hackathon repo.
7. **BYOK + Hosted Free Demo:** Hosted `gemini-3.1-flash-lite` proxy (rate-limited, server-side key only) + direct browser BYOK (**Gemini**, **Mozilla Otari**, **OpenAI-compatible**) + offline deterministic fallback.
8. **Automated Spec Tests & GitHub Actions CI:** `npm test` verifies hub manifest, all 3 peer manifests, `links.json` resolution, `runtime.js` exports, and wildcard CORS headers.

## Quickstart

```bash
npm install
npm test
npm run dev
```

*(Optional: copy `.env.example` to `.env.local` to supply your own server-side `GEMINI_API_KEY`. Without it, Demo Mode and browser BYOK work out of the box.)*

## Deploy on Vercel

1. Import this GitHub repo in Vercel.
2. Add optional server-side environment variable `GEMINI_API_KEY` (never use `NEXT_PUBLIC_`).
3. Deploy. All manifests and `/runtime.js` are served over HTTPS with `Access-Control-Allow-Origin: *`.

## License

MIT
