import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = path.resolve(import.meta.dirname, "../..");

interface HeaderEntry {
  key: string;
  value: string;
}

interface HeaderRule {
  source: string;
  headers: HeaderEntry[];
}

interface FirebaseJson {
  hosting: {
    public: string;
    cleanUrls?: boolean;
    rewrites?: Array<{ source: string; run?: { serviceId: string; region: string } }>;
    headers?: HeaderRule[];
  };
}

test("firebase.json configures security headers, cache control, noindex, and /api rewrite", () => {
  const raw = fs.readFileSync(path.join(ROOT, "firebase.json"), "utf-8");
  const cfg = JSON.parse(raw) as FirebaseJson;

  assert.equal(cfg.hosting.public, "out");
  assert.equal(cfg.hosting.cleanUrls, true);

  const apiRewrite = cfg.hosting.rewrites?.find((r) => r.source === "/api/**");
  assert.ok(apiRewrite, "Missing /api/** rewrite");
  assert.equal(apiRewrite.run?.serviceId, "chokepoint-core");
  assert.equal(apiRewrite.run?.region, "us-central1");

  const globalHeaders = cfg.hosting.headers?.find((h) => h.source === "**")?.headers ?? [];
  const headerMap = new Map(globalHeaders.map((h) => [h.key, h.value]));

  for (const requiredKey of [
    "Content-Security-Policy",
    "Strict-Transport-Security",
    "X-Content-Type-Options",
    "Referrer-Policy",
    "Permissions-Policy",
    "X-Frame-Options",
  ]) {
    assert.ok(headerMap.has(requiredKey), `Missing security header ${requiredKey}`);
  }
  assert.equal(headerMap.get("Strict-Transport-Security"), "max-age=86400");
  assert.equal(headerMap.has("X-Robots-Tag"), false, "X-Robots-Tag must not be global in firebase.json");
  const csp = headerMap.get("Content-Security-Policy") ?? "";
  assert.match(csp, /frame-ancestors 'none'/);
  const scriptSrc = csp.split(";").find((d) => d.trim().startsWith("script-src")) ?? "";
  assert.ok(scriptSrc.includes("'sha256-"), "script-src must use SHA-256 hashes");
  assert.equal(scriptSrc.includes("'unsafe-inline'"), false, "script-src must not allow unsafe-inline");
  assert.equal(headerMap.get("X-Content-Type-Options"), "nosniff");
  assert.equal(headerMap.get("X-Frame-Options"), "DENY");

  const staticHeaders =
    cfg.hosting.headers?.find((h) => h.source === "/_next/static/**")?.headers ?? [];
  assert.ok(
    staticHeaders.some(
      (h) => h.key === "Cache-Control" && h.value.includes("immutable")
    )
  );

  const htmlHeaders =
    cfg.hosting.headers?.find((h) => h.source === "**/*.html")?.headers ?? [];
  assert.ok(
    htmlHeaders.some(
      (h) => h.key === "Cache-Control" && h.value.includes("no-cache")
    )
  );
});

test("firebase-preview.yml uses WIF, 7d expiry, fork protection, and pinned SHAs", () => {
  const wfPath = path.join(ROOT, ".github/workflows/firebase-preview.yml");
  const wf = fs.readFileSync(wfPath, "utf-8");

  assert.doesNotMatch(wf, /pull_request_target/);
  assert.doesNotMatch(wf, /FIREBASE_SERVICE_ACCOUNT/);
  assert.match(wf, /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/);
  assert.match(wf, /id-token:\s*write/);
  assert.match(wf, /pull-requests:\s*write/);
  assert.match(wf, /--expires\s+7d/);
  assert.match(
    wf,
    /google-github-actions\/auth@7b53cdc2a387814ed14eec026287aac689ae8c9b/
  );
  assert.doesNotMatch(wf, /action-hosting-deploy/);
  assert.match(
    wf,
    /npx --yes firebase-tools@[0-9]+\.[0-9]+\.[0-9]+ hosting:channel:deploy/
  );
  assert.match(wf, /gh pr comment/);
});
