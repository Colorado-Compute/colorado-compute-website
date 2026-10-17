// Security-header coverage for the JSON (chat) responses, plus a strict-CSP
// directive guard. test/worker/security-headers.test.ts already covers the 405,
// 303 redirect, asset fallback, and csp-report (204) paths; this adds the
// /api/chat JSON responses (200 and 400), asserts the CSP that ships is strict
// where it matters (script-src locked, framing/objects denied), and confirms no
// server-fingerprint headers leak. Maps to OWASP A05 (Security Misconfiguration).

import { env } from "cloudflare:workers";
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { describe, expect, it } from "vitest";

import worker from "../../worker/index";
import { ALL_SECURITY_HEADERS, CSP_HEADER_NAME } from "../../worker/lib/security-headers";

const ORIGIN = "https://coloradoai.us";

function expectSecurityHeaders(res: Response): void {
  for (const [name, value] of ALL_SECURITY_HEADERS) {
    expect(res.headers.get(name), `${name} header`).toBe(value);
  }
}

const mockAI = {
  run: async () => ({ output_text: "Colorado Compute is a movement of Coloradans." }),
};

async function postChat(body: unknown, ai?: unknown): Promise<Response> {
  const ctx = createExecutionContext();
  const res = await worker.fetch(
    new Request(`${ORIGIN}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.201" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { ...env, AI: ai } as unknown as Env,
    ctx,
  );
  await waitOnExecutionContext(ctx);
  return res;
}

describe("security headers on /api/chat JSON responses", () => {
  it("attaches the full set to a successful (200) reply", async () => {
    const res = await postChat(
      { messages: [{ role: "user", content: "What is Colorado Compute?" }], sessionId: "h", mode: "anonymous" },
      mockAI,
    );
    expect(res.status).toBe(200);
    expectSecurityHeaders(res);
  });

  it("attaches the full set to a 400 (unparsable JSON)", async () => {
    const res = await postChat("{not json", mockAI);
    expect(res.status).toBe(400);
    expectSecurityHeaders(res);
  });
});

describe("the shipped CSP is strict where it matters", () => {
  it("locks scripts and denies framing/objects/base hijack", async () => {
    const res = await postChat("{not json", mockAI);
    const csp = res.headers.get(CSP_HEADER_NAME) ?? "";
    expect(csp.length).toBeGreaterThan(0);

    const directive = (name: string): string =>
      csp.split(";").map((d) => d.trim()).find((d) => d.startsWith(name)) ?? "";

    expect(directive("script-src")).not.toContain("'unsafe-inline'");
    expect(directive("script-src")).not.toContain("'unsafe-eval'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
  });
});

describe("no server-fingerprint headers leak", () => {
  it("does not emit Server or X-Powered-By", async () => {
    const res = await postChat("{not json", mockAI);
    expect(res.headers.get("X-Powered-By")).toBeNull();
    expect(res.headers.get("Server")).toBeNull();
  });
});
