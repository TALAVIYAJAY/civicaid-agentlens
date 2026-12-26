import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(repoRoot, relPath), "utf8"));
}

function listCodeFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...listCodeFiles(full));
    else if (/\.(ts|tsx|js|mjs|json)$/.test(entry.name)) results.push(full);
  }
  return results;
}

test("1. hub agent-manifest.json conforms to WWAW MVP spec", () => {
  const manifest = readJson("public/agent-manifest.json");
  assert.equal(manifest.spec_version, "0.1.0-mvp");
  assert.ok(manifest.site_name);
  assert.equal(manifest.runtime, "/runtime.js");
  assert.equal(manifest.peer_policy.mode, "consent-required");
  assert.equal(manifest.inference.stores_server_data, false);
  assert.ok(Array.isArray(manifest.networks) && manifest.networks.length >= 1);
  assert.ok(manifest.networks[0].front_agent);
  assert.ok(manifest.networks[0].definition_url);
  const netDisk = path.join(repoRoot, "public", manifest.networks[0].definition_url.replace(/^\//, ""));
  assert.ok(fs.existsSync(netDisk), "Hub network definition file must exist on disk");
});

test("2. hub network definition declares coordinator and privacy guardian agents", () => {
  const hubNet = readJson("public/networks/civicaid-hub.json");
  assert.equal(hubNet.id, "civicaid_hub");
  const ids = hubNet.agents.map((a) => a.id);
  assert.ok(ids.includes("civicaid_coordinator"));
  assert.ok(ids.includes("privacy_guardian"));
});

test("3. all 3 federated peer manifests are valid and enforce hard-blocked PII fields", () => {
  const peers = ["housing", "legal", "relief"];
  for (const peer of peers) {
    const manifest = readJson(`public/peers/${peer}/agent-manifest.json`);
    const network = readJson(`public/peers/${peer}/network.json`);
    assert.equal(manifest.spec_version, "0.1.0-mvp");
    assert.equal(manifest.peer_policy.mode, "consent-required");
    assert.ok(Array.isArray(manifest.peer_policy.rejected_fields));
    assert.ok(manifest.peer_policy.rejected_fields.includes("ssn"));
    assert.equal(manifest.networks[0].id, network.id);
    assert.equal(manifest.networks[0].front_agent, network.front_agent);
    assert.equal(manifest.inference.stores_server_data, false);
  }
});

test("4. links.json resolves all declared peer manifests on disk", () => {
  const links = readJson("public/links.json");
  const entries = Object.entries(links.links);
  assert.equal(entries.length, 3);
  for (const [id, meta] of entries) {
    const diskPath = path.join(repoRoot, "public", meta.manifest_url.replace(/^\//, ""));
    assert.ok(fs.existsSync(diskPath), `Missing peer manifest for ${id} at ${diskPath}`);
  }
});

test("5. runtime.js exports core WWAW browser primitives", () => {
  const runtime = fs.readFileSync(path.join(repoRoot, "public/runtime.js"), "utf8");
  assert.match(runtime, /export async function fetchManifest/);
  assert.match(runtime, /export async function discoverPeers/);
  assert.match(runtime, /export function filterPayloadByConsent/);
});

test("6. runtime.js filterPayloadByConsent allows approved safe fields only", async () => {
  const runtimeMod = await import(pathToFileURL(path.join(repoRoot, "public/runtime.js")).href);
  const res = runtimeMod.filterPayloadByConsent(
    {
      city_area: "Bengaluru South",
      household_size: "3",
      email: "user@example.com",
      phone: "+91 9876543210",
      ssn: "XXXX-XXXX-9912",
      notes: "skip me",
    },
    ["city_area", "household_size", "ssn"],
    { peer_policy: { rejected_fields: ["ssn"] } }
  );

  assert.deepEqual(res.shared, { city_area: "Bengaluru South", household_size: "3" });
  const reasons = Object.fromEntries(res.blocked.map((b) => [b.key, b.reason]));
  assert.equal(reasons.ssn, "blocked_by_peer_policy");
  assert.equal(reasons.email, "unconsented_pii");
  assert.equal(reasons.phone, "unconsented_pii");
  assert.equal(reasons.notes, "not_selected_by_user");
});

test("7. runtime.js filterPayloadByConsent handles null/empty payloads safely", async () => {
  const runtimeMod = await import(pathToFileURL(path.join(repoRoot, "public/runtime.js")).href);
  const res = runtimeMod.filterPayloadByConsent(null, null, null);
  assert.deepEqual(res.shared, {});
  assert.deepEqual(res.blocked, []);
});

test("8. vercel.json enables wildcard CORS for manifests, networks, peers, and runtime", () => {
  const vercel = readJson("vercel.json");
  assert.ok(Array.isArray(vercel.headers) && vercel.headers.length >= 2);
  for (const rule of vercel.headers) {
    const cors = rule.headers.find((h) => h.key === "Access-Control-Allow-Origin");
    assert.equal(cors?.value, "*");
  }
});

test("9. next.config.ts defines matching CORS headers for local dev & Next.js server", () => {
  const cfg = fs.readFileSync(path.join(repoRoot, "next.config.ts"), "utf8");
  assert.match(cfg, /Access-Control-Allow-Origin/);
  assert.match(cfg, /\/agent-manifest\.json/);
  assert.match(cfg, /\/runtime\.js/);
  assert.match(cfg, /\/peers\/:path\*/);
});

test("10. API route /api/llm configures timeout, maxDuration, rate limit, and Gemini 3.1 minimal thinking", () => {
  const route = fs.readFileSync(path.join(repoRoot, "src/app/api/llm/route.ts"), "utf8");
  assert.match(route, /export const maxDuration = 30/);
  assert.match(route, /AbortController/);
  assert.match(route, /RATE_LIMIT_MAX/);
  assert.match(route, /gemini-3\.1-flash-lite/);
  assert.match(route, /thinkingLevel:\s*"minimal"/);
  assert.match(route, /process\.env\.GEMINI_API_KEY/);
});

test("11. security hygiene: no hardcoded Gemini keys or NEXT_PUBLIC_GEMINI leaks", () => {
  const files = [
    ...listCodeFiles(path.join(repoRoot, "src")),
    ...listCodeFiles(path.join(repoRoot, "public")),
    ...listCodeFiles(path.join(repoRoot, "packages/agent-lens/src")),
  ];
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(content, /AIza[0-9A-Za-z_-]{20,}/, `Possible API key leak in ${file}`);
    assert.doesNotMatch(content, /NEXT_PUBLIC_GEMINI/, `Client-exposed Gemini env var in ${file}`);
  }
});

test("12. required MIT license, README live URL, and GitHub Actions CI workflow exist", () => {
  const license = fs.readFileSync(path.join(repoRoot, "LICENSE"), "utf8");
  assert.match(license, /MIT License/);
  const readme = fs.readFileSync(path.join(repoRoot, "README.md"), "utf8");
  assert.match(readme, /https:\/\/civicaid-agentlens-six\.vercel\.app/);
  const ci = fs.readFileSync(path.join(repoRoot, ".github/workflows/ci.yml"), "utf8");
  assert.match(ci, /npm test/);
  assert.match(ci, /npm run build/);
});
