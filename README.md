# CivicAid + AgentLens

> **Live Demo:** https://civicaid-agentlens-six.vercel.app

A privacy-first federated **Open Agentic Web** site (**CivicAid**) paired with a reusable, zero-dependency WWAW manifest validator and PII consent boundary guard (**`@wwaw/agent-lens`**).

Built for the **Open Agentic Web Challenge** (WWAW MVP Spec v0.1.0-mvp).

## Highlights

- **Conforming Open Agentic Website:** Publishes `/agent-manifest.json`, `/links.json`, `/runtime.js` (pure ES module), and `/networks/civicaid-hub.json` with wildcard CORS enabled via `vercel.json`.
- **3 Federated Peer Agent Sites:** Independent peer manifests & networks under `/peers/housing/`, `/peers/legal/`, and `/peers/relief/`, each enforcing `peer_policy.mode: "consent-required"` and `rejected_fields`.
- **Explicit Consent Gate & Zero Server Database:** No email/password login wall and no central DB. Visitors approve or redact every outbound field before it crosses to a peer site.
- **BYOK + Hosted Free Demo:** Supports Hosted Gemini (via rate-limited server-side `/api/llm`), direct BYOK **Gemini**, **Mozilla Otari**, **OpenAI-compatible**, and automatic offline simulation fallback.
- **Reusable Bonus Tool — `@wwaw/agent-lens` (`packages/agent-lens/`):** Open-source MIT package and live `/agentlens` studio to validate any WWAW site URL/JSON, audit CORS & `peer_policy`, and test PII boundary redaction.

## Local Development

```bash
npm install
cp .env.example .env.local   # optional: add GEMINI_API_KEY
npm run dev
```

## Production Build

```bash
npm run build
npm start
```

## Deploy on Vercel

1. Import this GitHub repository in Vercel.
2. Add optional environment variable `GEMINI_API_KEY` (server-side only — never use `NEXT_PUBLIC_`).
3. Deploy. All WWAW manifests and `/runtime.js` are served over HTTPS with `Access-Control-Allow-Origin: *`.

## License

MIT
