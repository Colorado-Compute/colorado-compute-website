import { expect, test } from "@playwright/test";

// Behavioral counterpart to test/unit/chat-rendering.security.test.ts (OWASP
// LLM05: Improper Output Handling). The server does not sanitize HTML in the
// model reply, so the client must render it as text. Here we intercept /api/chat
// and return a reply laced with active markup, then assert the browser shows it
// literally and never parses it into live nodes or runs it. Local-first (not in
// CI), like the rest of e2e/.

const MALICIOUS_REPLY =
  '<script>window.__xssExecuted = true;<\/script>' +
  '<img src=x onerror="window.__xssExecuted = true">' +
  "Hello from Ask Colorado Compute.";

test("chat reply with active markup is rendered as inert text, not executed", async ({ page }) => {
  await page.route("**/api/chat", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ reply: MALICIOUS_REPLY }),
    }),
  );

  await page.goto("/");

  // The assistant is flag-gated ({CHAT_LIVE && <ChatBox />}); if it is turned off
  // (PUBLIC_CHAT_LIVE=false, e.g. during a compliance hold) there is nothing to
  // test here. The static source guard in test/unit/chat-rendering.security.test.ts
  // covers the render contract regardless of the flag.
  test.skip((await page.locator("[data-chat]").count()) === 0, "The assistant is gated off");

  await page.locator("[data-input]").fill("Tell me about the pillars");
  await page.locator("[data-send]").click();

  const log = page.locator("[data-log]");
  // The reply text appears verbatim, including the literal tags.
  await expect(log).toContainText("Hello from Ask Colorado Compute.");
  await expect(log).toContainText("<script>");

  // No live nodes were created from the payload, and nothing executed.
  expect(await log.locator("script").count()).toBe(0);
  expect(await log.locator("img").count()).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { __xssExecuted?: boolean }).__xssExecuted)).toBeUndefined();
});
