// Worker integration tests for POST /api/campaign/send. Runs in the Cloudflare
// pool with a real in-memory D1 (subscribers + campaign_sends from 0004). The
// Resend transport is mocked with MSW (the same outbound-fetch pattern the
// Turnstile tests use), so we assert selection, recording, idempotency, the
// limit, auth, content routing, and the retryable-vs-permanent failure policy
// without any real network call.

import { env } from "cloudflare:workers";
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import worker from "../../worker/index";
import { CAMPAIGNS } from "../../worker/lib/campaigns";
import { LAUNCH_CAMPAIGN_ID, LAUNCH_SUBJECT } from "../../worker/lib/campaigns/launch";
import { SCORECARD_CAMPAIGN_ID } from "../../worker/lib/campaigns/scorecard";
import { server } from "./server";

// Both real campaigns are retired pre-rename letters that the send handler
// refuses (campaigns/index.ts). The send pipeline is exercised through two
// test-only fixture ids that reuse their content builders, registered for this
// file only. The test imports the same module instance the worker uses.
const SEND_FIXTURE = "test-send-fixture";
const LAUNCH_FIXTURE = "test-launch-fixture";
beforeAll(() => {
  CAMPAIGNS[SEND_FIXTURE] = { ...CAMPAIGNS[SCORECARD_CAMPAIGN_ID], id: SEND_FIXTURE };
  CAMPAIGNS[LAUNCH_FIXTURE] = { ...CAMPAIGNS[LAUNCH_CAMPAIGN_ID], id: LAUNCH_FIXTURE };
});
afterAll(() => {
  delete CAMPAIGNS[SEND_FIXTURE];
  delete CAMPAIGNS[LAUNCH_FIXTURE];
});

const ORIGIN = "https://coloradoai.us";
const RESEND = "https://api.resend.com/emails";
const TOKEN = "test-admin-token"; // matches CAMPAIGN_ADMIN_TOKEN in vitest.config.ts

interface ResendPayload {
  from: string;
  to: string;
  reply_to: string;
  subject: string;
  html?: string;
  text?: string;
  headers?: Record<string, string>;
}

// Captured Resend POST bodies for the current test. Reset per test.
let captured: ResendPayload[];

// Register the default all-OK Resend mock (captures every body). server.use is
// last-in-first-out, so re-registering this mid-test overrides an earlier
// failure mock (used to let a second call succeed where the first was failing).
function okResend(): void {
  server.use(
    http.post(RESEND, async ({ request }) => {
      captured.push((await request.json()) as ResendPayload);
      return HttpResponse.json({ id: "test-id" }, { status: 200 });
    }),
  );
}

// Override the default all-OK Resend mock to fail specific recipients by status
// (429/5xx are retryable, other 4xx permanent). server.use is last-in-first-out,
// so this takes precedence over the beforeEach default.
function failResendWhen(decide: (p: ResendPayload) => number): void {
  server.use(
    http.post(RESEND, async ({ request }) => {
      const body = (await request.json()) as ResendPayload;
      captured.push(body);
      const status = decide(body);
      return status >= 200 && status < 300
        ? HttpResponse.json({ id: "test-id" }, { status: 200 })
        : HttpResponse.json({ message: "error", name: "error" }, { status });
    }),
  );
}

async function seedSubs(n: number, status = "subscribed"): Promise<void> {
  for (let i = 0; i < n; i++) {
    await env.DB.prepare(
      `INSERT OR REPLACE INTO subscribers
         (email, first_name, last_name, source_lists, status, unsub_token, created_at)
       VALUES (?, ?, '', 'list1', ?, ?, datetime('now'))`,
    )
      .bind(`c${i}@example.com`, `User${i}`, status, `tok-${i}`)
      .run();
  }
}

async function clearAll(): Promise<void> {
  await env.DB.prepare("DELETE FROM subscribers").run();
  await env.DB.prepare("DELETE FROM campaign_sends").run();
}

async function send(
  body: Record<string, unknown>,
  auth: string | null = TOKEN,
): Promise<Response> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (auth) headers.Authorization = `Bearer ${auth}`;
  const ctx = createExecutionContext();
  const res = await worker.fetch(
    new Request(`${ORIGIN}/api/campaign/send`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
    env,
    ctx,
  );
  await waitOnExecutionContext(ctx);
  return res;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

describe("POST /api/campaign/send", () => {
  beforeEach(async () => {
    captured = [];
    // Default: every Resend POST succeeds and is captured. Failure tests override.
    okResend();
    await clearAll();
  });
  afterEach(clearAll);

  it("returns 401 without a bearer token", async () => {
    const res = await send({ campaign: SEND_FIXTURE }, null);
    expect(res.status).toBe(401);
    expect(captured.length).toBe(0);
  });

  it("returns 401 with the wrong token", async () => {
    const res = await send({ campaign: SEND_FIXTURE }, "wrong");
    expect(res.status).toBe(401);
    expect(captured.length).toBe(0);
  });

  it("rejects an unknown campaign id on a real send", async () => {
    await seedSubs(2);
    const res = await send({ campaign: "no-such-campaign", limit: 10 });
    const json = (await res.json()) as Json;
    expect(res.status).toBe(400);
    expect(json.error).toBe("unknown campaign");
    expect(captured.length).toBe(0);
    const recorded = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM campaign_sends",
    ).first<{ n: number }>();
    expect(recorded?.n).toBe(0);
  });

  it.each([
    ["the scorecard letter", SCORECARD_CAMPAIGN_ID],
    ["the launch letter", LAUNCH_CAMPAIGN_ID],
  ])("refuses %s as a retired pre-rename campaign (410, nothing sent)", async (_label, id) => {
    await seedSubs(2);
    for (const body of [{ campaign: id, limit: 10 }, { campaign: id, dryRun: true }]) {
      const res = await send(body);
      const json = (await res.json()) as Json;
      expect(res.status).toBe(410);
      expect(json.error).toBe("retired pre-rename campaign");
      expect(json.campaign).toBe(id);
    }
    expect(captured.length).toBe(0);
    const recorded = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM campaign_sends",
    ).first<{ n: number }>();
    expect(recorded?.n).toBe(0);
  });

  it("refuses a bare send (the default campaign id is retired)", async () => {
    await seedSubs(1);
    const res = await send({ limit: 10 });
    expect(res.status).toBe(410);
    expect(captured.length).toBe(0);
  });

  it("dryRun reports remaining and sends nothing", async () => {
    await seedSubs(3);
    const res = await send({ campaign: SEND_FIXTURE, dryRun: true });
    const json = (await res.json()) as Json;
    expect(res.status).toBe(200);
    expect(json.dryRun).toBe(true);
    expect(json.remaining).toBe(3);
    expect(captured.length).toBe(0);
  });

  it("sends to subscribers, records them, and maps a compliant Resend payload", async () => {
    await seedSubs(3);
    const res = await send({ campaign: SEND_FIXTURE, limit: 10 });
    const json = (await res.json()) as Json;
    expect(json.sent).toBe(3);
    expect(json.failed).toBe(0);
    expect(json.remaining).toBe(0);
    expect(captured.length).toBe(3);

    const first = captured[0];
    expect(first.from).toBe('"Paul Foley, Colorado Compute" <updates@email.coloradoai.us>');
    expect(first.reply_to).toBe("paul@coloradocompute.org");
    expect(first.headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(first.headers?.["List-Unsubscribe"]).toMatch(
      /^<https:\/\/coloradoai\.us\/api\/unsubscribe\?token=/,
    );
    expect(first.html).toContain("https://coloradoai.us/framework/");

    const recorded = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM campaign_sends WHERE campaign_id='${SEND_FIXTURE}' AND status='sent'`,
    ).first<{ n: number }>();
    expect(recorded?.n).toBe(3);
  });

  it("routes content by campaign id (launch letter)", async () => {
    await seedSubs(1);
    const res = await send({ campaign: LAUNCH_FIXTURE, limit: 10 });
    const json = (await res.json()) as Json;
    expect(json.sent).toBe(1);
    expect(captured[0].subject).toBe(LAUNCH_SUBJECT);
    expect(captured[0].html).toContain("https://coloradoai.us/join/");
  });

  it("is idempotent: a second call does not resend anyone", async () => {
    await seedSubs(2);
    await send({ campaign: SEND_FIXTURE, limit: 10 });
    captured = [];
    const res = await send({ campaign: SEND_FIXTURE, limit: 10 });
    const json = (await res.json()) as Json;
    expect(json.sent).toBe(0);
    expect(json.remaining).toBe(0);
    expect(captured.length).toBe(0);
  });

  it("respects the requested limit and reports the remainder", async () => {
    await seedSubs(5);
    const res = await send({ campaign: SEND_FIXTURE, limit: 2 });
    const json = (await res.json()) as Json;
    expect(json.sent).toBe(2);
    expect(json.remaining).toBe(3);
    expect(captured.length).toBe(2);
  });

  it("skips unsubscribed recipients", async () => {
    await env.DB.prepare(
      `INSERT INTO subscribers (email, first_name, status, unsub_token, created_at) VALUES
         ('sub@example.com','A','subscribed','t-sub',datetime('now')),
         ('uns@example.com','B','unsubscribed','t-uns',datetime('now'))`,
    ).run();
    const res = await send({ campaign: SEND_FIXTURE, limit: 10 });
    const json = (await res.json()) as Json;
    expect(json.sent).toBe(1);
    expect(captured[0].to).toBe("sub@example.com");
  });

  it("treats a fully-failing batch as systemic and does not burn the list", async () => {
    await seedSubs(3);
    failResendWhen(() => 500); // every send transiently fails
    const res = await send({ campaign: SEND_FIXTURE, limit: 10 });
    const json = (await res.json()) as Json;
    expect(json.sent).toBe(0);
    expect(json.failed).toBe(3);
    expect(json.systemic).toBe(true);
    expect(json.remaining).toBe(3); // still eligible, nothing recorded
    const recorded = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM campaign_sends WHERE campaign_id='${SEND_FIXTURE}'`,
    ).first<{ n: number }>();
    expect(recorded?.n).toBe(0);
  });

  it("records a permanent per-recipient failure so it is skipped next time", async () => {
    await seedSubs(2);
    failResendWhen((p) => (p.to === "c1@example.com" ? 422 : 200)); // c1 permanently rejected
    const res = await send({ campaign: SEND_FIXTURE, limit: 10 });
    const json = (await res.json()) as Json;
    expect(json.sent).toBe(1);
    expect(json.failed).toBe(1);
    expect(json.systemic).toBe(false);
    expect(json.remaining).toBe(0); // c0 sent, c1 recorded failed: neither eligible

    const failed = await env.DB.prepare(
      `SELECT status FROM campaign_sends WHERE campaign_id='${SEND_FIXTURE}' AND email='c1@example.com'`,
    ).first<{ status: string }>();
    expect(failed?.status).toBe("failed");

    captured = [];
    const second = await send({ campaign: SEND_FIXTURE, limit: 10 });
    expect(((await second.json()) as Json).sent).toBe(0);
    expect(captured.length).toBe(0);
  });

  it("leaves a retryable per-recipient failure eligible for the next call", async () => {
    await seedSubs(2);
    failResendWhen((p) => (p.to === "c1@example.com" ? 429 : 200)); // c1 rate-limited
    const res = await send({ campaign: SEND_FIXTURE, limit: 10 });
    const json = (await res.json()) as Json;
    expect(json.sent).toBe(1);
    expect(json.failed).toBe(1);
    expect(json.systemic).toBe(false);
    expect(json.remaining).toBe(1); // c1 not recorded, still eligible

    const recorded = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM campaign_sends WHERE campaign_id='${SEND_FIXTURE}' AND email='c1@example.com'`,
    ).first<{ n: number }>();
    expect(recorded?.n).toBe(0);

    // Restore the all-OK mock so the second call reaches c1.
    okResend();
    captured = [];
    const second = await send({ campaign: SEND_FIXTURE, limit: 10 });
    const json2 = (await second.json()) as Json;
    expect(json2.sent).toBe(1);
    expect(json2.remaining).toBe(0);
    expect(captured[0].to).toBe("c1@example.com");
  });
});
