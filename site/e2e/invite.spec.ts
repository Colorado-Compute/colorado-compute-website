import { expect, test } from "@playwright/test";

// Clipboard reads need explicit permission; localhost is a secure context, so
// the async Clipboard API path (not the fallback) runs here.
test.use({ permissions: ["clipboard-read", "clipboard-write"] });

test("a copy button puts the message text on the clipboard", async ({ page }) => {
  await page.goto("/invite/");

  const block = page.locator(".copy-block").first();
  const expected = ((await block.locator("[data-copy-source]").textContent()) ?? "").trim();
  expect(expected.length).toBeGreaterThan(0);

  await block.getByRole("button", { name: /copy/i }).click();

  const clip = (await page.evaluate(() => navigator.clipboard.readText())).trim();
  expect(clip).toBe(expected);

  // The button confirms the copy to sighted users.
  await expect(block.getByRole("button")).toHaveText(/Copied/);
});

test("the Invite tab in the main nav reaches the page", async ({ page }) => {
  await page.goto("/");
  await page.locator('header a[href="/invite/"]').first().click();
  await expect(page).toHaveURL(/\/invite\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
