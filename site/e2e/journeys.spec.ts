import { expect, test } from "@playwright/test";

test("framework deep join counts selected commitments", async ({ page }) => {
  await page.goto("/framework/");
  await page.locator('input[name="commitments"][value="federal-investment"]').check();
  await page.locator('input[name="commitments"][value="council-90-days"]').check();
  await expect(page.locator("[data-commit-count]").first()).toHaveText("2");
  await expect(page.locator('form[action="/api/join"] input[name="name"]')).toBeVisible();
});

test("a pillar pledge carries over and pre-fills the framework join", async ({ page }) => {
  // Build a platform on the Lead page.
  await page.goto("/lead/");
  const leadPledge = page.locator('input[name="commitments"][value="federal-investment"]');
  await leadPledge.check();
  await expect(page.locator("[data-commit-count]").first()).toHaveText("1");
  await expect(page.locator("[data-commit-overall]").first()).toHaveText("1");

  // It follows the visitor to the deep join, pre-checked.
  await page.goto("/framework/");
  await expect(
    page.locator('input[name="commitments"][value="federal-investment"]'),
  ).toBeChecked();
  await expect(page.locator("[data-commit-count]").first()).toHaveText("1");
});

test("home join is light and names no pillars", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('form[action="/api/join"] input[name="name"]')).toBeVisible();
  await expect(page.locator('form[action="/api/join"] input[name="email"]')).toBeVisible();
  await expect(page.locator('input[name="commitments"]')).toHaveCount(0);
  await page.locator('a.btn[href="#join"]').first().click();
  await expect(page.locator("#join")).toBeInViewport();
});

test("primary navigation reaches the framework page", async ({ page }) => {
  await page.goto("/");
  await page.locator('a[href="/framework/"]').first().click();
  await expect(page).toHaveURL(/\/framework\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("the header Join CTA reaches the dedicated join page", async ({ page }) => {
  await page.goto("/");
  await page.locator('header a[href="/join/"]').first().click();
  await expect(page).toHaveURL(/\/join\/$/);
  await expect(page.locator('form[action="/api/join"] input[name="name"]')).toBeVisible();
});

test("an unknown route serves the custom 404", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist/");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: /does not exist/i })).toBeVisible();
});
