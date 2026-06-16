import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import { ALL_SECURITY_HEADERS } from "../../worker/lib/security-headers";

const ORIGIN = "https://coloradoai.us";

function fetchWorker(path: string, init?: RequestInit): Promise<Response> {
  return exports.default.fetch(new Request(`${ORIGIN}${path}`, { redirect: "manual", ...init }));
}

// Assert a response carries every security header with the canonical value.
function expectSecurityHeaders(res: Response): void {
  for (const [name, value] of ALL_SECURITY_HEADERS) {
    expect(res.headers.get(name), `${name} header`).toBe(value);
  }
}

describe("security headers on Worker responses", () => {
  it("attaches them to a 405 (GET on a POST-only endpoint)", async () => {
    const res = await fetchWorker("/api/join", { method: "GET" });
    expect(res.status).toBe(405);
    expect(res.headers.get("Allow")).toBe("POST");
    expectSecurityHeaders(res);
  });

  it("attaches them to a validation redirect (303)", async () => {
    // An invalid contact POST is rejected before the Turnstile step, so it needs
    // no network mock and deterministically returns a 303 back to the form.
    const body = new FormData();
    body.set("email", "not-an-email");
    const res = await fetchWorker("/api/contact", { method: "POST", body });
    expect(res.status).toBe(303);
    expect(new URL(res.headers.get("location") ?? "", ORIGIN).searchParams.get("error")).toBe(
      "invalid",
    );
    expectSecurityHeaders(res);
  });

  it("attaches them to the asset fallback (non-API path)", async () => {
    const res = await fetchWorker("/some-unknown-page/", { method: "GET" });
    expect(res.status).not.toBe(405);
    expectSecurityHeaders(res);
  });
});

describe("POST /api/csp-report", () => {
  it("accepts a report and returns 204 with security headers", async () => {
    const report = JSON.stringify({ "csp-report": { "violated-directive": "script-src" } });
    const res = await fetchWorker("/api/csp-report", {
      method: "POST",
      headers: { "content-type": "application/csp-report" },
      body: report,
    });
    expect(res.status).toBe(204);
    expectSecurityHeaders(res);
  });

  it("accepts an empty report body (best-effort) and still returns 204", async () => {
    const res = await fetchWorker("/api/csp-report", { method: "POST" });
    expect(res.status).toBe(204);
  });

  it("rejects a non-POST with 405", async () => {
    const res = await fetchWorker("/api/csp-report", { method: "GET" });
    expect(res.status).toBe(405);
    expect(res.headers.get("Allow")).toBe("POST");
  });
});
