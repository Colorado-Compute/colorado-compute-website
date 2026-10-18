import { expect, test } from "./fixtures";

test.describe("join form client behavior", () => {
  test("stamps the submit-speed timestamp on load", async ({ page }) => {
    await page.goto("/");
    const ts = await page.locator("#join-ts").inputValue();
    expect(Number(ts)).toBeGreaterThan(0);
  });

  test("loads the Turnstile widget script", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.locator('script[src*="challenges.cloudflare.com/turnstile"]'),
    ).toHaveCount(1);
  });

  // Pins e2e/fixtures.ts: the Turnstile request is answered by the local stub, so
  // the widget renders with no external network. If the components ever load
  // Turnstile from another URL, the fixture aborts it, the widget silently goes
  // missing from every a11y scan, and this test fails instead.
  test("renders the widget from the local Turnstile stub (no external network)", async ({ page }) => {
    await page.goto("/");
    const widget = page.locator('.cf-turnstile[data-turnstile-stub="rendered"]');
    await expect(widget).toHaveCount(1);
    await expect(widget.locator("iframe[title]")).toHaveCount(1);
    await expect(widget.locator('input[name="cf-turnstile-response"]')).toHaveCount(1);
  });

  test("surfaces the invalid error from ?error=invalid", async ({ page }) => {
    await page.goto("/?error=invalid");
    await expect(page.locator("#form-error")).toBeVisible();
    await expect(page.locator("#form-error-detail")).toContainText("valid email");
  });

  test("surfaces the verification error from ?error=verification", async ({ page }) => {
    await page.goto("/?error=verification");
    await expect(page.locator("#form-error")).toBeVisible();
    await expect(page.locator("#form-error-detail")).toContainText("spam check");
  });

  test("shows no error box on a clean load", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#form-error")).toBeHidden();
  });
});

test("contact form surfaces the invalid error from ?error=invalid", async ({ page }) => {
  await page.goto("/contact/?error=invalid");
  await expect(page.locator("#form-error")).toBeVisible();
});
