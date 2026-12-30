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
});
