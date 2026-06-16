import { env, exports } from "cloudflare:workers";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { server } from "./server";

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const ORIGIN = "https://coloradoai.us";

// The rate-limit binding is enforced only on Cloudflare's network, never in the
// local pool, so these tests override env.FORM_RATE_LIMIT with a stub to drive
// the over-limit, fail-open, and per-form-key paths deterministically.
const realLimiter = env.FORM_RATE_LIMIT;
function stubLimiter(limit: (opts: { key: string }) => Promise<{ success: boolean }>): void {
  (env as unknown as { FORM_RATE_LIMIT: { limit: typeof limit } }).FORM_RATE_LIMIT = { limit };
}

function turnstile(success: boolean): void {
  server.use(http.post(SITEVERIFY, () => HttpResponse.json({ success })));
}

async function clearJoins(): Promise<void> {
  await env.DB.prepare("DELETE FROM join_submissions").run();
}

function joinBody(): FormData {
  const fd = new FormData();
  fd.set("name", "Ada Lovelace");
  fd.set("email", "ada@example.com");
  fd.set("cf-turnstile-response", "dummy-token");
  return fd;
}

async function postJoin(body: FormData): Promise<Response> {
  return exports.default.fetch(
    new Request(`${ORIGIN}/api/join`, { method: "POST", body, redirect: "manual" }),
  );
}

function location(res: Response): URL {
  return new URL(res.headers.get("location") ?? "", ORIGIN);
}

async function joinCount(): Promise<number> {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM join_submissions").first<{ n: number }>();
  return row?.n ?? 0;
}

describe("form rate limiting", () => {
  beforeEach(async () => {
    turnstile(true);
    await clearJoins();
  });
  afterEach(async () => {
    (env as unknown as { FORM_RATE_LIMIT: unknown }).FORM_RATE_LIMIT = realLimiter;
    await clearJoins();
  });

  it("blocks a submission when the limiter reports over the limit", async () => {
    stubLimiter(async () => ({ success: false }));
    const res = await postJoin(joinBody());
    expect(res.status).toBe(303);
    expect(location(res).pathname).toBe("/join/");
    expect(location(res).searchParams.get("error")).toBe("ratelimit");
    expect(await joinCount()).toBe(0); // blocked before any DB write
  });

  it("fails open: a limiter error still lets a real submission through", async () => {
    stubLimiter(async () => {
      throw new Error("limiter down");
    });
    const res = await postJoin(joinBody());
    expect(res.status).toBe(303);
    expect(location(res).pathname).toBe("/join/thanks/");
    expect(await joinCount()).toBe(1);
  });

  it("keys per form: the limit key carries the form path", async () => {
    const keys: string[] = [];
    stubLimiter(async ({ key }) => {
      keys.push(key);
      return { success: !key.includes("/api/join") };
    });
    const res = await postJoin(joinBody());
    expect(location(res).searchParams.get("error")).toBe("ratelimit");
    expect(keys[0]).toContain("/api/join");
  });
});
