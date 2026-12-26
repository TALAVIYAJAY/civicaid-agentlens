# @wwaw/agent-lens

Zero-dependency, browser-compatible validator and PII consent boundary guard for the **Open Agentic Web (WWAW) MVP Specification**.

Built as a reusable open-source component alongside **CivicAid** for the Cognizant Open Agentic Web Challenge.

## What It Checks

1. **Manifest Structure (`agent-manifest.json`)** — validates `spec_version`, `site_name`, `runtime`, `networks[]` (`id`, `front_agent`, `definition_url`, `capabilities`).
2. **Peer Policy Security (`peer_policy`)** — audits `mode` (`closed`, `consent-required`, `open`), `allowed_peers`, explicit field consent, and rejected PII fields.
3. **Interoperability Readiness** — flags missing `links_file` or `inference` BYOK metadata.
4. **PII Boundary Guard (`auditPayloadBoundary`)** — scans outbound cross-site agent payloads for emails, phone numbers, SSNs, Aadhaar/PAN, addresses, bank details, and unconsented fields before they leave the browser.

## Usage

```ts
import { validateAgentManifest, auditPayloadBoundary } from "@wwaw/agent-lens";

const report = validateAgentManifest(manifestJson, { corsHeader: "*" });
console.log(report.score, report.grade, report.checks);

const boundary = auditPayloadBoundary(
  { city_area: "Bengaluru South", email: "user@example.com", household_size: "3" },
  ["city_area", "household_size"],
  ["ssn"]
);
// boundary.shared -> { city_area: "Bengaluru South", household_size: "3" }
// boundary.blocked -> [{ key: "email", reason: "unconsented_pii", severity: "high" }]
```

## License

MIT
