import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { getApiBaseUrl } from "../../src/lib/config.ts";
import { apiFetch } from "../../src/lib/apiClient.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");

test("getApiBaseUrl uses relative same-host path in production and 127.0.0.1 only in development", () => {
  assert.equal(getApiBaseUrl(undefined, "production"), "");
  assert.equal(getApiBaseUrl(undefined, "development"), "http://127.0.0.1:8000");
  assert.equal(getApiBaseUrl("https://api.example.test/"), "https://api.example.test");
});

test("getApiBaseUrl strips trailing /api so clients never produce /api/api", () => {
  for (const raw of ["/api", "/api/", "", "https://x.example/api", "https://x.example/api/"]) {
    const base = getApiBaseUrl(raw, "production");
    const finalUrl = `${base}/api/v1/auth/session`;
    assert.equal(finalUrl.includes("/api/api"), false, `Unexpected /api/api for raw=${raw}: ${finalUrl}`);
  }
  assert.equal(getApiBaseUrl("/api", "production"), "");
  assert.equal(getApiBaseUrl("/api/", "production"), "");
  assert.equal(getApiBaseUrl("https://x.example/api", "production"), "https://x.example");
});

test("apiFetch builds non-duplicated /api URLs for all base variants", async () => {
  const prevBase = process.env.NEXT_PUBLIC_API_BASE_URL;
  const prevFetch = globalThis.fetch;
  const seenUrls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    seenUrls.push(String(input));
    return new Response("{}", { status: 200 });
  }) as typeof fetch;
  try {
    for (const raw of ["/api", "/api/", "", "https://x.example/api"]) {
      process.env.NEXT_PUBLIC_API_BASE_URL = raw;
      await apiFetch("/api/v1/auth/session", "POST", { id_token: "t" });
    }
    assert.deepEqual(seenUrls, [
      "/api/v1/auth/session",
      "/api/v1/auth/session",
      "/api/v1/auth/session",
      "https://x.example/api/v1/auth/session",
    ]);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevBase === undefined) {
      delete process.env.NEXT_PUBLIC_API_BASE_URL;
    } else {
      process.env.NEXT_PUBLIC_API_BASE_URL = prevBase;
    }
  }
});

test("root deployment has no GitHub Pages CNAME and no basePath or assetPrefix", () => {
  assert.equal(
    fs.existsSync(path.join(ROOT, "public/CNAME")),
    false,
    "public/CNAME is only for GitHub Pages and must be removed",
  );

  const nextCfg = fs.readFileSync(path.join(ROOT, "next.config.ts"), "utf-8");
  assert.equal(nextCfg.includes("basePath"), false);
  assert.equal(nextCfg.includes("assetPrefix"), false);
});
