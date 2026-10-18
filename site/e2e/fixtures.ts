import { expect, test as base } from "@playwright/test";

// Every e2e spec imports `test` and `expect` from this file, never from
// "@playwright/test" directly. test/unit/e2e-fixture-imports.test.ts enforces that,
// because the auto fixture below is what keeps the suite off the external network.
//
// Why. site-e2e is a required check, and page.goto waits for the window `load`
// event, which waits for every subresource. The five form pages (/, /join/,
// /feedback/, /contact/, /press/) load Cloudflare Turnstile's api.js from
// challenges.cloudflare.com, and the widget then loads a challenge iframe from the
// same host. On 2026-10-18 one of those requests stalled on a CI runner, /contact/
// never fired `load`, and "a11y: /contact/ has no WCAG A/AA violations" hit the 30s
// test timeout while every other page took about 1s (PR #13, site-e2e attempt 1).
// A required check must not depend on a third party's latency.
//
// What. For every browser context, any http(s) request that leaves the local
// preview origin (the baseURL in playwright.config.ts) is answered here, so nothing
// leaves the runner:
//   - Turnstile's api.js is served from TURNSTILE_STUB below.
//   - Everything else (for example the Web Analytics beacon, present only when
//     PUBLIC_CF_BEACON_TOKEN is set at build time) is aborted at once.
// A spec's own page.route handlers still win over these context routes (Playwright
// gives page routes precedence), so the API stubs in chat-xss and one-tax are
// unaffected.

// A stand-in for https://challenges.cloudflare.com/turnstile/v0/api.js. The forms use
// implicit rendering (a `.cf-turnstile` div, no JS calls), so the stub renders what
// the real widget leaves inside that div: a titled iframe at the widget's normal
// 300x65 size, and the hidden `cf-turnstile-response` input carrying the dummy token
// Cloudflare documents for its test site keys. The page layout, and axe's iframe
// rules, therefore see an iframe where production has one. What the a11y specs no
// longer scan is Cloudflare's own widget document, which is third-party code this
// site cannot change and the source of the stall. It also exposes `window.turnstile`
// so a future explicit render does not throw. The specs never submit a form (the
// POST contract is covered by the Worker integration tests).
const TURNSTILE_STUB = `(() => {
  const TOKEN = "XXXX.DUMMY.TOKEN.XXXX";
  const FRAME_DOC = '<!doctype html><html lang="en"><head><title>Security check</title></head><body><p>Success!</p></body></html>';
  let next = 0;
  function render(target) {
    const el = typeof target === "string" ? document.querySelector(target) : target;
    if (!el || el.dataset.turnstileStub) return undefined;
    el.dataset.turnstileStub = "rendered";
    const frame = document.createElement("iframe");
    frame.title = "Cloudflare Turnstile security check (e2e stub)";
    frame.width = "300";
    frame.height = "65";
    frame.style.border = "0";
    frame.srcdoc = FRAME_DOC;
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = "cf-turnstile-response";
    input.value = TOKEN;
    el.append(frame, input);
    return String(next++);
  }
  window.turnstile = {
    render,
    reset() {},
    remove() {},
    getResponse: () => TOKEN,
    isExpired: () => false,
    ready: (cb) => cb(),
  };
  const scan = () => document.querySelectorAll(".cf-turnstile").forEach((el) => render(el));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan);
  else scan();
})();
`;

const TURNSTILE_API = "https://challenges.cloudflare.com/turnstile/v0/api.js";

export const test = base.extend<{ offlineNetwork: void }>({
  offlineNetwork: [
    async ({ context, baseURL }, use) => {
      if (!baseURL) throw new Error("e2e fixtures need use.baseURL (playwright.config.ts)");
      const local = new URL(baseURL).origin;
      await context.route(
        (url) => (url.protocol === "http:" || url.protocol === "https:") && url.origin !== local,
        (route) => {
          const url = new URL(route.request().url());
          if (`${url.origin}${url.pathname}` === TURNSTILE_API) {
            return route.fulfill({ status: 200, contentType: "text/javascript", body: TURNSTILE_STUB });
          }
          return route.abort("blockedbyclient");
        },
      );
      await use();
    },
    { auto: true },
  ],
});

export { expect };
