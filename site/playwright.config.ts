import { defineConfig, devices } from "@playwright/test";

// Local-first E2E. Scope: client journeys + error states + deep a11y, against
// the built static site served by `astro preview`. The form POST contract is
// covered by the Worker integration tests, so these specs never submit and
// need no Turnstile, D1, or email. Not wired into CI (run with `npm run
// test:e2e` after `npx playwright install`).
const PORT = 4321;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Build the static site, then serve dist/ exactly as `astro preview` does.
    command: "npm run build && npm run preview:dist",
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
