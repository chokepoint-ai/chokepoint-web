import { expect, test } from "@playwright/test";

test("auth checkboxes gate login, memory & save-prompts default off, and legal placeholder routes load", async ({
  page,
}) => {
  await page.goto("/");

  const googleBtn = page.getByTestId("btn-google-login");
  const magicBtn = page.getByTestId("btn-magic-link");
  await expect(googleBtn).toBeDisabled();
  await expect(magicBtn).toBeDisabled();

  await page.getByTestId("checkbox-us-residence").check();
  await expect(googleBtn).toBeDisabled();
  await page.getByTestId("checkbox-terms").check();
  await expect(googleBtn).toBeEnabled();
  await expect(magicBtn).toBeEnabled();

  await expect(page.getByTestId("checkbox-memory-enabled")).not.toBeChecked();
  await expect(page.getByTestId("checkbox-save-prompts")).not.toBeChecked();

  for (const route of ["/privacy.html", "/terms.html", "/cookie.html"]) {
    await page.goto(route);
    await expect(page.getByText(/Struttura segnaposto/i)).toBeVisible();
  }
});
