import { expect, test } from "@playwright/test";

test.describe("join form client behavior", () => {
  test("stamps the submit-speed timestamp on load", async ({ page }) => {
    await page.goto("/join/");
    const ts = await page.locator("#join-ts").inputValue();
    expect(Number(ts)).toBeGreaterThan(0);
  });

  test("loads the Turnstile widget script", async ({ page }) => {
    await page.goto("/join/");
    await expect(
      page.locator('script[src*="challenges.cloudflare.com/turnstile"]'),
    ).toHaveCount(1);
  });

  test("surfaces the invalid error from ?error=invalid", async ({ page }) => {
    await page.goto("/join/?error=invalid");
    await expect(page.locator("#form-error")).toBeVisible();
    await expect(page.locator("#form-error-detail")).toContainText("valid email");
  });

  test("surfaces the verification error from ?error=verification", async ({ page }) => {
    await page.goto("/join/?error=verification");
    await expect(page.locator("#form-error")).toBeVisible();
    await expect(page.locator("#form-error-detail")).toContainText("spam check");
  });

  test("shows no error box on a clean load", async ({ page }) => {
    await page.goto("/join/");
    await expect(page.locator("#form-error")).toBeHidden();
  });
});

test("contact form surfaces the invalid error from ?error=invalid", async ({ page }) => {
  await page.goto("/contact/?error=invalid");
  await expect(page.locator("#form-error")).toBeVisible();
});
