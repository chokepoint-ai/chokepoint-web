import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { getApiBaseUrl } from "../../src/lib/config.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");

test("getApiBaseUrl uses relative same-host path in production and 127.0.0.1 only in development", () => {
  assert.equal(getApiBaseUrl(undefined, "production"), "");
  assert.equal(getApiBaseUrl(undefined, "development"), "http://127.0.0.1:8000");
  assert.equal(getApiBaseUrl("https://api.example.test/"), "https://api.example.test");
});

test("root deployment uses public/CNAME and has no basePath or assetPrefix", () => {
  const cname = fs.readFileSync(path.join(ROOT, "public/CNAME"), "utf-8").trim();
  assert.equal(cname, "chokepoint-ai.lucasacchi.net");

  const nextCfg = fs.readFileSync(path.join(ROOT, "next.config.ts"), "utf-8");
  assert.equal(nextCfg.includes("basePath"), false);
  assert.equal(nextCfg.includes("assetPrefix"), false);
});
