import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  bootstrapAndCreateSession,
  clearPendingMagicLinkEmail,
  formatAuthErrorMessage,
  readPendingMagicLinkEmail,
  savePendingMagicLinkEmail,
} from "../../src/lib/authFlow.ts";
import { TERMS_VERSION } from "../../src/lib/legalPlaceholders.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");

test("bootstrapAndCreateSession calls bootstrap with Bearer, refreshes token(true), then calls session", async () => {
  const events: string[] = [];
  const prevFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    events.push(`${init?.method}:${url}:auth=${headers.get("Authorization") ?? ""}`);
    if (url.endsWith("/api/v1/auth/bootstrap")) {
      const parsed = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      assert.equal(parsed.us_residence_declared, true);
      assert.equal(parsed.terms_accepted, true);
      assert.equal(parsed.declaration_text_version, TERMS_VERSION);
      return new Response(JSON.stringify({ tenant_id: "t-new", role: "owner" }), { status: 200 });
    }
    if (url.endsWith("/api/v1/auth/session")) {
      const parsed = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      assert.equal(parsed.id_token, "refreshed-token-with-claims");
      return new Response(JSON.stringify({ tenant_id: "t-new", role: "owner" }), { status: 200 });
    }
    throw new Error(`Unexpected URL: ${url}`);
  }) as typeof fetch;

  const fakeUser = {
    async getIdToken(forceRefresh?: boolean): Promise<string> {
      events.push(`getIdToken:${Boolean(forceRefresh)}`);
      return forceRefresh ? "refreshed-token-with-claims" : "initial-token-no-claims";
    },
  };

  try {
    await bootstrapAndCreateSession(fakeUser, {
      usResidenceDeclared: true,
      termsAccepted: true,
      declarationTextVersion: TERMS_VERSION,
      appCheckToken: "ac-tok",
    });
    assert.deepEqual(events, [
      "getIdToken:false",
      "POST:/api/v1/auth/bootstrap:auth=Bearer initial-token-no-claims",
      "getIdToken:true",
      "POST:/api/v1/auth/session:auth=",
    ]);
  } finally {
    globalThis.fetch = prevFetch;
  }
});

test("bootstrapAndCreateSession stops before refresh and session if bootstrap fails", async () => {
  const events: string[] = [];
  const prevFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    events.push(url);
    return new Response(JSON.stringify({ detail: "Email not verified" }), { status: 403 });
  }) as typeof fetch;

  const fakeUser = {
    async getIdToken(forceRefresh?: boolean): Promise<string> {
      events.push(`getIdToken:${Boolean(forceRefresh)}`);
      return "initial-token";
    },
  };

  try {
    await assert.rejects(
      () =>
        bootstrapAndCreateSession(fakeUser, {
          usResidenceDeclared: true,
          termsAccepted: true,
          declarationTextVersion: TERMS_VERSION,
        }),
      /Email non verificata/i
    );
    assert.deepEqual(events, ["getIdToken:false", "/api/v1/auth/bootstrap"]);
  } finally {
    globalThis.fetch = prevFetch;
  }
});

test("formatAuthErrorMessage maps 401, 403 variants, 422, 429, 503 in Italian without leaking tokens", () => {
  assert.match(formatAuthErrorMessage(401, "Invalid token"), /non valida o scaduta/i);
  assert.match(formatAuthErrorMessage(403, "Email not verified"), /Email non verificata/i);
  assert.match(
    formatAuthErrorMessage(403, "Tenant claim missing; complete /api/v1/auth/bootstrap"),
    /claim tenant mancante/i
  );
  assert.match(
    formatAuthErrorMessage(403, "Untrusted origin for cookie-authenticated mutation"),
    /Origin\/CSRF/i
  );
  assert.match(formatAuthErrorMessage(422, "Validation error"), /422/);
  assert.match(formatAuthErrorMessage(429, "Rate limit"), /429/);
  assert.match(formatAuthErrorMessage(503, "Service unavailable"), /503/);
  const msg = formatAuthErrorMessage(401, "Bearer secret-jwt-token");
  assert.equal(msg.includes("secret-jwt-token"), false);
});

test("magic link email storage saves and clears only email in localStorage", () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };
  try {
    savePendingMagicLinkEmail("luca@example.com");
    assert.equal(readPendingMagicLinkEmail(), "luca@example.com");
    assert.equal(store.size, 1);
    clearPendingMagicLinkEmail();
    assert.equal(readPendingMagicLinkEmail(), "");
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window: unknown }).window = prevWindow;
    }
  }
});

test("AuthPanel and ProfileMemoryPanel implement magic link completion mode, session gating, and dark theme", () => {
  const authSrc = fs.readFileSync(path.join(ROOT, "src/components/AuthPanel.tsx"), "utf-8");
  const profileSrc = fs.readFileSync(path.join(ROOT, "src/components/ProfileMemoryPanel.tsx"), "utf-8");

  // No duplicate handleLogout or handleRevokeSessions
  assert.equal(authSrc.match(/async function handleLogout/g)?.length ?? 0, 1);
  assert.equal(authSrc.match(/async function handleRevokeSessions/g)?.length ?? 0, 1);

  // Explicit magic link completion mode + URL cleanup
  assert.match(authSrc, /Completa accesso/);
  assert.match(authSrc, /history\.replaceState/);
  assert.match(authSrc, /bg-slate-900/);

  // ProfileMemoryPanel session gating + 401 message + dark theme
  assert.match(profileSrc, /Accedi di nuovo/);
  assert.match(profileSrc, /Sessione scaduta, accedi di nuovo/);
  assert.match(profileSrc, /bg-slate-900/);
});
