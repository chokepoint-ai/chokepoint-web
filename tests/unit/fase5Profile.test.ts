import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { buildApiRequestInit } from "../../src/lib/apiClient.ts";
import {
  DEFAULT_RECAPTCHA_SITE_KEY,
  resolveRecaptchaSiteKey,
} from "../../src/lib/firebaseClient.ts";
import {
  TERMS_ACCEPTANCE_PLACEHOLDER,
  TERMS_VERSION,
  US_RESIDENCE_PLACEHOLDER,
} from "../../src/lib/legalPlaceholders.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");

test("legal placeholders live in dedicated module and contain no final legal prose", () => {
  assert.ok(TERMS_VERSION.startsWith("placeholder-"));
  assert.match(US_RESIDENCE_PLACEHOLDER, /segnaposto/i);
  assert.match(TERMS_ACCEPTANCE_PLACEHOLDER, /segnaposto/i);
});

test("buildApiRequestInit always sets credentials=include and attaches X-Requested-With on mutations", () => {
  const getInit = buildApiRequestInit("GET");
  assert.equal(getInit.credentials, "include");
  const getHeaders = new Headers(getInit.headers);
  assert.equal(getHeaders.has("X-CSRF-Token"), false);
  assert.equal(getHeaders.has("X-Requested-With"), false);

  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    const mutInit = buildApiRequestInit(method, { ok: true });
    assert.equal(mutInit.credentials, "include");
    const mutHeaders = new Headers(mutInit.headers);
    assert.equal(mutHeaders.get("X-Requested-With"), "XMLHttpRequest");
    assert.equal(mutHeaders.has("X-CSRF-Token"), false);
  }

  const postInit = buildApiRequestInit("POST", { ok: true }, { csrfToken: "csrf-abc" });
  const postHeaders = new Headers(postInit.headers);
  assert.equal(postHeaders.get("X-CSRF-Token"), "csrf-abc");
  assert.equal(postHeaders.get("X-Requested-With"), "XMLHttpRequest");
  assert.equal(postHeaders.get("Content-Type"), "application/json");
});

test("page.tsx routes all API calls through apiFetch without raw fetch or X-User-Id", () => {
  const pageSrc = fs.readFileSync(path.join(ROOT, "src/app/page.tsx"), "utf8");
  assert.doesNotMatch(pageSrc, /\bfetch\s*\(/);
  assert.doesNotMatch(pageSrc, /X-User-Id/);
  assert.match(pageSrc, /apiFetch/);
});

test("ProfileMemoryPanel shows approved account deletion retention message", () => {
  const profileSrc = fs.readFileSync(path.join(ROOT, "src/components/ProfileMemoryPanel.tsx"), "utf8");
  assert.match(
    profileSrc,
    /Account e dati eliminati subito\. I log tecnici, senza contenuti, si cancellano da soli entro 30 giorni\./
  );
  assert.doesNotMatch(profileSrc, /scadenza retention 30 giorni/i);
});

test("App Check uses public ReCaptchaEnterprise site key and firebase client enforces inMemoryPersistence", () => {
  assert.equal(
    resolveRecaptchaSiteKey(undefined),
    "6Lffu1QuAAAAAACMwrSMqQss6I8W0ji5eXIHpV4o"
  );
  assert.equal(DEFAULT_RECAPTCHA_SITE_KEY, "6Lffu1QuAAAAAACMwrSMqQss6I8W0ji5eXIHpV4o");
  const clientSrc = fs.readFileSync(path.join(ROOT, "src/lib/firebaseClient.ts"), "utf8");
  assert.match(clientSrc, /inMemoryPersistence/);
  assert.match(clientSrc, /ReCaptchaEnterpriseProvider/);
  assert.doesNotMatch(clientSrc, /localStorage|sessionStorage/);
});

test("empty placeholder pages exist for /privacy, /terms, and /cookie", () => {
  for (const route of ["privacy", "terms", "cookie"]) {
    const filePath = path.join(ROOT, "src", "app", route, "page.tsx");
    assert.ok(fs.existsSync(filePath), `Missing placeholder page ${filePath}`);
    const content = fs.readFileSync(filePath, "utf8");
    assert.match(content, /segnaposto/i);
  }
});
