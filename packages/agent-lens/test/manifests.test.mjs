import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(repoRoot, relPath), "utf8"));
}

test("hub agent-manifest.json conforms to WWAW MVP spec", () => {
  const manifest = readJson("public/agent-manifest.json");
  assert.equal(manifest.spec_version, "0.1.0-mvp");
  assert.ok(manifest.site_name);
  assert.equal(manifest.runtime, "/runtime.js");
  assert.equal(manifest.peer_policy.mode, "consent-required");
  assert.equal(manifest.inference.stores_server_data, false);
  assert.ok(Array.isArray(manifest.networks) && manifest.networks.length >= 1);
  assert.ok(manifest.networks[0].front_agent);
  assert.ok(manifest.networks[0].definition_url);
});

test("all 3 federated peer manifests are valid and enforce hard-blocked PII fields", () => {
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
  }
});

test("links.json resolves all declared peer manifests on disk", () => {
  const links = readJson("public/links.json");
  const entries = Object.entries(links.links);
  assert.equal(entries.length, 3);
  for (const [id, meta] of entries) {
    const diskPath = path.join(repoRoot, "public", meta.manifest_url.replace(/^\//, ""));
    assert.ok(fs.existsSync(diskPath), `Missing peer manifest for ${id} at ${diskPath}`);
  }
});

test("runtime.js exists and exports core WWAW browser primitives", () => {
  const runtime = fs.readFileSync(path.join(repoRoot, "public/runtime.js"), "utf8");
  assert.match(runtime, /export async function fetchManifest/);
  assert.match(runtime, /export async function discoverPeers/);
  assert.match(runtime, /export function filterPayloadByConsent/);
});

test("vercel.json enables wildcard CORS for manifests and runtime", () => {
  const vercel = readJson("vercel.json");
  assert.ok(Array.isArray(vercel.headers) && vercel.headers.length >= 2);
  for (const rule of vercel.headers) {
    const cors = rule.headers.find((h) => h.key === "Access-Control-Allow-Origin");
    assert.equal(cors?.value, "*");
  }
});
