import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

async function mockBackendApis(page: Page): Promise<void> {
  let activeBottleneck = "conversion";
  const streams: Array<{
    id: string;
    user_id: string;
    method_playbook_id: string;
    playbook_version: string;
    target_stage: string;
    status: string;
    proof_artifact: null | { type: string; payload_url: string; blind_test_passed: null };
    created_at: string;
  }> = [];

  await page.route("**/api/v1/playbooks", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "landing-page-pas",
          name: "Copywriting & Landing Page (PAS / AIDA)",
          version: "1.0.0",
          target_stage: "conversion",
          steps: [
            {
              order: 1,
              title: "Problema-Agitazione-Soluzione sopra la piega",
              instruction: "Esplicita il dolore del target prima della CTA.",
              strategic_rationale:
                "La chiarezza sul problema riduce il bounce e massimizza la conversione.",
            },
          ],
        },
      ]),
    });
  });

  await page.route("**/api/v1/context", async (route) => {
    const body = route.request().postDataJSON() as { active_bottleneck: string };
    activeBottleneck = body.active_bottleneck;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });

  await page.route("**/api/v1/settings/llm", async (route) => {
    if (route.request().method() === "DELETE") {
      await route.fulfill({ status: 204 });
      return;
    }
    const body = route.request().postDataJSON() as {
      provider: string;
      models: { reasoning: string; light: string; blind_test: string };
      credential: string;
    };
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        provider: body.provider,
        base_url: null,
        models: body.models,
        key_last4: body.credential.slice(-4),
        key_status: "valid",
        updated_at: new Date().toISOString(),
      }),
    });
  });

  await page.route("**/api/v1/streams", async (route) => {
    const body = route.request().postDataJSON() as {
      id: string;
      method_playbook_id: string;
      target_stage: string;
      prompt: string;
    };
    if (body.target_stage !== activeBottleneck) {
      await route.fulfill({
        status: 422,
        contentType: "application/json",
        body: JSON.stringify({
          detail: `Target stage '${body.target_stage}' does not match active_bottleneck '${activeBottleneck}'`,
        }),
      });
      return;
    }
    const created = {
      id: body.id,
      user_id: "local-dev-user",
      method_playbook_id: body.method_playbook_id,
      playbook_version: "1.0.0",
      target_stage: body.target_stage,
      status: "draft",
      proof_artifact: null,
      created_at: new Date().toISOString(),
    };
    streams.push(created);
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify(created),
    });
  });

  await page.route("**/api/v1/streams/*/advance", async (route) => {
    const url = route.request().url();
    const match = /\/streams\/([^/]+)\/advance$/.exec(url);
    const streamId = match?.[1] ?? "";
    const body = route.request().postDataJSON() as { target_status: string };
    const found = streams.find((s) => s.id === streamId);
    if (!found) {
      await route.fulfill({ status: 404 });
      return;
    }
    if (body.target_status === "awaiting_proof") {
      found.status = "awaiting_proof";
      found.proof_artifact = {
        type: "diff",
        payload_url: `local://proofs/${streamId}/diff.json`,
        blind_test_passed: null,
      };
    } else if (body.target_status === "approved") {
      found.status = "approved";
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(found),
    });
  });

  await page.route("**/api/usage/summary", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        tenant_id: "local-dev-user",
        month: "2026-12",
        pricing_version: "2026-12-30.v3",
        disclaimer:
          "Stima indicativa basata sui prezzi di listino pubblici; il conto reale è quello del tuo provider BYOK.",
        current_month: {
          calls: 12,
          errors: 0,
          input_tokens: 150000,
          output_tokens: 30000,
          estimated_cost_usd: 1.25,
          cost_status: "estimated",
        },
        by_provider_model: [
          {
            provider: "openai",
            model: "gpt-4o-mini",
            calls: 10,
            errors: 0,
            input_tokens: 100000,
            output_tokens: 20000,
            estimated_cost_usd: 1.25,
            cost_status: "estimated",
          },
          {
            provider: "openrouter",
            model: "custom-unlisted",
            calls: 2,
            errors: 0,
            input_tokens: 50000,
            output_tokens: 10000,
            estimated_cost_usd: null,
            cost_status: "unknown",
          },
        ],
        monthly_history: [],
      }),
    });
  });

  await page.route("**/api/usage/forecast", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        tenant_id: "local-dev-user",
        month: "2026-12",
        status: "ok",
        status_label: "stima con intervallo",
        disclaimer:
          "Stima indicativa basata sui prezzi di listino pubblici; il conto reale è quello del tuo provider BYOK.",
        warning: null,
        linear_pace_projection: 2.5,
        interval: { low: 1.8, expected: 2.5, high: 3.2 },
        end_of_current_month: { low: 1.8, expected: 2.5, high: 3.2 },
        end_of_next_month: { low: 2.0, expected: 2.8, high: 3.6 },
      }),
    });
  });
}

test.describe("3-Panel Static Workspace E2E (mocked API)", () => {
  test("1. active_bottleneck, BYOK masking and dispersive action block", async ({ page }) => {
    await mockBackendApis(page);
    await page.goto("/");

    await page.getByTestId("bottleneck-conversion").click();
    await page.getByTestId("save-context-btn").click();

    await page.getByTestId("open-byok-btn").click();
    await page.getByTestId("byok-key-input").fill("demo-byok-token-4321");
    await page.getByTestId("save-byok-btn").click();
    await expect(page.getByTestId("byok-status-summary")).toContainText("****4321");

    await page.getByTestId("stream-stage-select").selectOption("acquisition");
    await page.getByTestId("stream-prompt-input").fill("Generate 30 social posts");
    await page.getByTestId("create-stream-btn").click();
    await expect(page.getByTestId("stream-error-banner")).toBeVisible();
  });

  test("2. max 3 tabs cap and proof_artifact approval", async ({ page }) => {
    await mockBackendApis(page);
    await page.goto("/");

    await page.getByTestId("bottleneck-conversion").click();
    await page.getByTestId("save-context-btn").click();

    await page.getByTestId("stream-stage-select").selectOption("conversion");
    for (let i = 1; i <= 3; i++) {
      await page.getByTestId("stream-prompt-input").fill(`Optimize section ${i}`);
      await page.getByTestId("create-stream-btn").click();
      await expect(page.getByTestId("active-streams-count")).toHaveText(`${i} / 3 attivi`);
    }
    await expect(page.getByTestId("create-stream-btn")).toBeDisabled();
    await expect(page.getByTestId("approve-stream-btn")).toBeDisabled();

    await page.getByTestId("generate-proof-btn").click();
    await expect(page.getByTestId("proof-diff-viewer")).toContainText("diff");
    await page.getByTestId("human-approval-checkbox").check();
    await page.getByTestId("approve-stream-btn").click();
    await expect(page.getByTestId("approve-stream-btn")).toHaveText("Stream Approvato");
  });

  test("3. usage summary, unknown model label, forecast intervals and BYOK disclaimer", async ({
    page,
  }) => {
    await mockBackendApis(page);
    await page.goto("/");

    await expect(page.getByTestId("usage-forecast-section")).toBeVisible();
    await expect(page.getByTestId("demo-data-badge")).toBeVisible();
    await expect(page.getByTestId("demo-data-badge")).toHaveText("Dati dimostrativi");
    await expect(page.getByTestId("usage-byok-disclaimer")).toContainText("BYOK");
    await expect(page.getByTestId("usage-forecast-section")).toContainText("non stimato");
    await expect(page.getByTestId("forecast-current-interval")).toContainText("Atteso: $2.50");
    await expect(page.getByTestId("forecast-next-interval")).toContainText("Atteso: $2.80");
  });

  test("4. demo badge shows when summary fails and unavailable forecast is distinct from insufficient history", async ({
    page,
  }) => {
    await mockBackendApis(page);

    // Case A: summary fails, forecast returns demo data -> demo badge still visible
    await page.route("**/api/usage/summary", async (route) => {
      await route.fulfill({ status: 500, body: "error" });
    });
    await page.goto("/");
    await expect(page.getByTestId("usage-forecast-section")).toBeVisible();
    await expect(page.getByTestId("demo-data-badge")).toHaveText("Dati dimostrativi");

    // Case B: summary ok, forecast fails -> shows unavailable message, NOT insufficient history
    await mockBackendApis(page);
    await page.route("**/api/usage/forecast", async (route) => {
      await route.fulfill({ status: 500, body: "error" });
    });
    await page.goto("/");
    await expect(page.getByTestId("forecast-unavailable-msg")).toContainText(
      "Previsione non disponibile"
    );
    await expect(page.getByTestId("forecast-insufficient-msg")).toHaveCount(0);
  });

  test("5. static export has no 127.0.0.1 and loads cleanly under firebase.json CSP", async ({
    page,
  }) => {
    const outDir = path.resolve(process.cwd(), "out");
    const stack = [outDir];
    while (stack.length > 0) {
      const dir = stack.pop()!;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          stack.push(full);
        } else if (entry.name.endsWith(".html") || entry.name.endsWith(".js")) {
          const content = fs.readFileSync(full, "utf-8");
          expect(content).not.toContain("127.0.0.1");
        }
      }
    }

    const firebaseCfg = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "firebase.json"), "utf-8")
    ) as {
      hosting: {
        headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
      };
    };
    const csp = firebaseCfg.hosting.headers
      .find((h) => h.source === "**")
      ?.headers.find((h) => h.key === "Content-Security-Policy")?.value;
    expect(csp).toBeTruthy();

    await mockBackendApis(page);
    await page.route("**/*", async (route) => {
      const req = route.request();
      const url = req.url();
      if (
        req.resourceType() === "document" &&
        url.startsWith("http://127.0.0.1:") &&
        !url.includes("/api/")
      ) {
        const parsed = new URL(url);
        const rel = parsed.pathname === "/" ? "index.html" : `${parsed.pathname.replace(/^\/+/, "")}.html`;
        const htmlPath = path.join(outDir, rel);
        if (fs.existsSync(htmlPath)) {
          await route.fulfill({
            status: 200,
            headers: {
              "content-type": "text/html; charset=utf-8",
              "content-security-policy": csp!,
            },
            body: fs.readFileSync(htmlPath),
          });
          return;
        }
      }
      await route.fallback();
    });

    const cspViolations: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" && msg.text().toLowerCase().includes("content security policy")) {
        cspViolations.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      cspViolations.push(err.message);
    });

    await page.goto("/");
    await expect(page.getByTestId("bottleneck-conversion")).toBeVisible();
    expect(cspViolations).toEqual([]);
  });

  test("6. new user auth mock rejects /session with 403 until /bootstrap with Bearer completes", async ({
    page,
  }) => {
    await mockBackendApis(page);
    let bootstrapped = false;
    await page.route("**/api/v1/auth/bootstrap", async (route) => {
      const authHeader = await route.request().headerValue("authorization");
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        await route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify({ detail: "Missing bearer token" }),
        });
        return;
      }
      bootstrapped = true;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ tenant_id: "t-e2e-new", role: "owner" }),
      });
    });
    await page.route("**/api/v1/auth/session", async (route) => {
      if (!bootstrapped) {
        await route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({
            detail: "Tenant claim missing; complete /api/v1/auth/bootstrap",
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ tenant_id: "t-e2e-new", role: "owner" }),
      });
    });

    await page.goto("/");
    const result = await page.evaluate(async () => {
      const preSession = await fetch("/api/v1/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_token: "token-no-claims" }),
      });
      const boot = await fetch("/api/v1/auth/bootstrap", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer token-no-claims",
        },
        body: JSON.stringify({
          us_residence_declared: true,
          terms_accepted: true,
          declaration_text_version: "2026-12-30",
        }),
      });
      const postSession = await fetch("/api/v1/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_token: "token-with-claims" }),
      });
      return {
        preStatus: preSession.status,
        preBody: await preSession.json(),
        bootStatus: boot.status,
        postStatus: postSession.status,
      };
    });
    expect(result.preStatus).toBe(403);
    expect(result.preBody.detail).toContain("Tenant claim missing");
    expect(result.bootStatus).toBe(200);
    expect(result.postStatus).toBe(200);
  });
});
