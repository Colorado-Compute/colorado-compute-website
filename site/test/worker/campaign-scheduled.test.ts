// Worker tests for the launch-send branch of scheduled() (the hands-off cron in
// wrangler.jsonc). Runs in the Cloudflare pool with a real in-memory D1 and the
// Resend transport mocked with MSW, the same harness as campaign.test.ts. We
// drive worker.scheduled() directly with a fake ScheduledController to assert the
// guards that keep a hands-off blast safe: the launch-day date guard, the
// LAUNCH_PAUSED kill-switch, the ~1,600 warm-up cap, the per-minute drain, and
// the drained-ledger no-op. The actual per-batch send mechanics (selection,
// recording, idempotency, the 200 limit) are covered by campaign.test.ts.

import { env } from "cloudflare:workers";
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { http, HttpResponse } from "msw";
import { beforeEach, afterEach, describe, expect, it } from "vitest";

import worker from "../../worker/index";
import { LAUNCH_CAMPAIGN_ID } from "../../worker/lib/campaigns/launch";
import { server } from "./server";

const RESEND = "https://api.resend.com/emails";

// Cron strings must match wrangler.jsonc exactly: scheduled() branches on them.
const WARMUP_CRON = "0,2,4,6,8,10,12,14 16 * * *";
const DRAIN_CRON = "* 17,18 * * *";

// scheduledTime is ms since epoch (the runtime parses it with new Date()). Launch
// day is 2026-06-29 UTC; the warm-up hour is 16:00 UTC, the drain hour 17:00 UTC.
const WARMUP_TS = Date.UTC(2026, 5, 29, 16, 0, 0); // month is 0-based: 5 = June
const DRAIN_TS = Date.UTC(2026, 5, 29, 17, 0, 0);
const NON_LAUNCH_TS = Date.UTC(2026, 5, 28, 16, 0, 0); // a day early

const WARMUP_CAP = 1600;

interface ResendPayload {
  to: string;
}
let captured: ResendPayload[];

function okResend(): void {
  server.use(
    http.post(RESEND, async ({ request }) => {
      captured.push((await request.json()) as ResendPayload);
      return HttpResponse.json({ id: "test-id" }, { status: 200 });
    }),
  );
}

async function seedSubs(n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    await env.DB.prepare(
      `INSERT OR REPLACE INTO subscribers
         (email, first_name, last_name, source_lists, status, unsub_token, created_at)
       VALUES (?, ?, '', 'list1', 'subscribed', ?, datetime('now'))`,
    )
      .bind(`c${i}@example.com`, `User${i}`, `tok-${i}`)
      .run();
  }
}

// Pre-record `n` sent rows for the launch campaign in one statement, so the
// warm-up cap can be exercised without seeding thousands of subscribers.
async function preloadSent(n: number): Promise<void> {
  await env.DB.prepare(
    `WITH RECURSIVE seq(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM seq WHERE x < ?)
       INSERT INTO campaign_sends (campaign_id, email, status, sent_at)
       SELECT ?, 'sent' || x || '@example.com', 'sent', datetime('now') FROM seq`,
  )
    .bind(n, LAUNCH_CAMPAIGN_ID)
    .run();
}

async function clearAll(): Promise<void> {
  await env.DB.prepare("DELETE FROM subscribers").run();
  await env.DB.prepare("DELETE FROM campaign_sends").run();
}

type Controller = Parameters<NonNullable<typeof worker.scheduled>>[0];

async function runCron(cron: string, scheduledTime: number): Promise<void> {
  const controller = { cron, scheduledTime, type: "scheduled", noRetry() {} } as Controller;
  const ctx = createExecutionContext();
  await worker.scheduled!(controller, env, ctx);
  await waitOnExecutionContext(ctx);
}

async function sentCount(): Promise<number> {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM campaign_sends WHERE campaign_id = ? AND status = 'sent'`,
  )
    .bind(LAUNCH_CAMPAIGN_ID)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

describe("scheduled() launch send", () => {
  beforeEach(async () => {
    captured = [];
    okResend();
    await clearAll();
  });
  afterEach(async () => {
    delete (env as unknown as { LAUNCH_PAUSED?: string }).LAUNCH_PAUSED;
    await clearAll();
  });

  it("sends nothing on a non-launch day (date guard)", async () => {
    await seedSubs(3);
    await runCron(WARMUP_CRON, NON_LAUNCH_TS);
    expect(captured.length).toBe(0);
    expect(await sentCount()).toBe(0);
  });

  it("sends nothing when LAUNCH_PAUSED is set (kill-switch)", async () => {
    await seedSubs(3);
    (env as unknown as { LAUNCH_PAUSED?: string }).LAUNCH_PAUSED = "1";
    await runCron(WARMUP_CRON, WARMUP_TS);
    expect(captured.length).toBe(0);
    expect(await sentCount()).toBe(0);
  });

  it("warm-up fire sends to the eligible recipients and records them", async () => {
    await seedSubs(3);
    await runCron(WARMUP_CRON, WARMUP_TS);
    expect(captured.length).toBe(3);
    expect(await sentCount()).toBe(3);
  });

  it("warm-up fire sends nothing once the ~1,600 cap is reached", async () => {
    await preloadSent(WARMUP_CAP); // ledger already at the cap
    await seedSubs(2); // fresh, still-eligible subscribers
    await runCron(WARMUP_CRON, WARMUP_TS);
    expect(captured.length).toBe(0);
    expect(await sentCount()).toBe(WARMUP_CAP); // unchanged
  });

  it("drain fire (17:00 UTC) is not capped and sends the eligible batch", async () => {
    // Above the warm-up cap on the ledger, but the drain hour ignores the cap.
    await preloadSent(WARMUP_CAP);
    await seedSubs(4);
    await runCron(DRAIN_CRON, DRAIN_TS);
    expect(captured.length).toBe(4);
    expect(await sentCount()).toBe(WARMUP_CAP + 4);
  });

  it("does nothing once the campaign is drained (remaining guard)", async () => {
    // No eligible subscribers seeded: remainingFor() is 0.
    await runCron(DRAIN_CRON, DRAIN_TS);
    expect(captured.length).toBe(0);
  });
});
