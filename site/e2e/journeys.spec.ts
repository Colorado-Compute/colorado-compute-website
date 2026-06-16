import { expect, test } from "@playwright/test";

test("home scorecard selections carry over into the join form", async ({ page }) => {
  await page.goto("/");

  await page.locator('input[name="commitments"][value="federal-investment"]').check();
  await page.locator('input[name="commitments"][value="council-90-days"]').check();
  await expect(page.locator("[data-commit-count]").first()).toHaveText("2");

  // localStorage (coai:commitments) carries the selection across pages.
  await page.goto("/join/");
  await expect(
    page.locator('input[name="commitments"][value="federal-investment"]'),
  ).toBeChecked();
  await expect(
    page.locator('input[name="commitments"][value="council-90-days"]'),
  ).toBeChecked();
  await expect(page.locator("[data-commit-count]").first()).toHaveText("2");
});

test("primary navigation reaches the framework page", async ({ page }) => {
  await page.goto("/");
  await page.locator('a[href="/framework/"]').first().click();
  await expect(page).toHaveURL(/\/framework\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("an unknown route serves the custom 404", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist/");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: /does not exist/i })).toBeVisible();
});
