// Worker integration tests for POST /api/campaign/send. Runs in the Cloudflare
// pool with a real in-memory D1 (subscribers + campaign_sends from 0004). The
// CAMPAIGN_EMAIL binding is stubbed per call (the binding-override pattern from
// chat.test.ts) so we assert selection, recording, idempotency, the limit, auth,
// and the systemic-failure guard without depending on the local email simulator.

import { env } from "cloudflare:workers";
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import worker from "../../worker/index";

const ORIGIN = "https://coloradoai.us";
const TOKEN = "test-admin-token"; // matches CAMPAIGN_ADMIN_TOKEN in vitest.config.ts

interface SendArg {
  from: { email: string; name: string };
  to: string;
  replyTo: string;
  subject: string;
  html?: string;
  text?: string;
  headers?: Record<string, string>;
}

function stubEmail(captured: SendArg[], mode: "ok" | "throw" = "ok") {
  return {
    send: async (msg: SendArg) => {
      captured.push(msg);
      if (mode === "throw") throw new Error("send failed");
      return { messageId: "test-msg" };
    },
  };
}

function envWith(stub: unknown): Env {
  return { ...env, CAMPAIGN_EMAIL: stub } as unknown as Env;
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
  stub: unknown,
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
    envWith(stub),
    ctx,
  );
  await waitOnExecutionContext(ctx);
  return res;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

describe("POST /api/campaign/send", () => {
  beforeEach(clearAll);
  afterEach(clearAll);

  it("returns 401 without a bearer token", async () => {
    const captured: SendArg[] = [];
    const res = await send({ campaign: "t" }, stubEmail(captured), null);
    expect(res.status).toBe(401);
    expect(captured.length).toBe(0);
  });

  it("returns 401 with the wrong token", async () => {
    const captured: SendArg[] = [];
    const res = await send({ campaign: "t" }, stubEmail(captured), "wrong");
    expect(res.status).toBe(401);
    expect(captured.length).toBe(0);
  });

  it("dryRun reports remaining and sends nothing", async () => {
    await seedSubs(3);
    const captured: SendArg[] = [];
    const res = await send({ campaign: "t1", dryRun: true }, stubEmail(captured));
    const json = (await res.json()) as Json;
    expect(res.status).toBe(200);
    expect(json.dryRun).toBe(true);
    expect(json.remaining).toBe(3);
    expect(captured.length).toBe(0);
  });

  it("sends to subscribers, records them, and stamps compliant headers", async () => {
    await seedSubs(3);
    const captured: SendArg[] = [];
    const res = await send({ campaign: "t2", limit: 10 }, stubEmail(captured));
    const json = (await res.json()) as Json;
    expect(json.sent).toBe(3);
    expect(json.failed).toBe(0);
    expect(json.remaining).toBe(0);
    expect(captured.length).toBe(3);

    const first = captured[0];
    expect(first.from.email).toBe("updates@email.coloradoai.us");
    expect(first.from.name).toBe("Paul Foley, Colorado AI");
    expect(first.replyTo).toBe("paul@coloradoai.us");
    expect(first.headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(first.headers?.["List-Unsubscribe"]).toMatch(
      /^<https:\/\/coloradoai\.us\/api\/unsubscribe\?token=/,
    );
    expect(first.html).toContain("https://coloradoai.us/framework/");

    const recorded = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM campaign_sends WHERE campaign_id='t2' AND status='sent'",
    ).first<{ n: number }>();
    expect(recorded?.n).toBe(3);
  });

  it("is idempotent: a second call does not resend anyone", async () => {
    await seedSubs(2);
    await send({ campaign: "t3", limit: 10 }, stubEmail([]));
    const captured: SendArg[] = [];
    const res = await send({ campaign: "t3", limit: 10 }, stubEmail(captured));
    const json = (await res.json()) as Json;
    expect(json.sent).toBe(0);
    expect(json.remaining).toBe(0);
    expect(captured.length).toBe(0);
  });

  it("respects the requested limit and reports the remainder", async () => {
    await seedSubs(5);
    const captured: SendArg[] = [];
    const res = await send({ campaign: "t4", limit: 2 }, stubEmail(captured));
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
    const captured: SendArg[] = [];
    const res = await send({ campaign: "t5", limit: 10 }, stubEmail(captured));
    const json = (await res.json()) as Json;
    expect(json.sent).toBe(1);
    expect(captured[0].to).toBe("sub@example.com");
  });

  it("treats a fully-failing batch as systemic and does not burn the list", async () => {
    await seedSubs(3);
    const captured: SendArg[] = [];
    const res = await send({ campaign: "t6", limit: 10 }, stubEmail(captured, "throw"));
    const json = (await res.json()) as Json;
    expect(json.sent).toBe(0);
    expect(json.failed).toBe(3);
    expect(json.systemic).toBe(true);
    expect(json.remaining).toBe(3); // still eligible, nothing recorded
    const recorded = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM campaign_sends WHERE campaign_id='t6'",
    ).first<{ n: number }>();
    expect(recorded?.n).toBe(0);
  });
});
