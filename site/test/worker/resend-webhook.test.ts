// Worker integration tests for POST /api/resend-webhook. Runs in the Cloudflare
// pool with a real in-memory D1 (campaign_events from 0005, campaign_sends from
// 0004). The endpoint makes no outbound calls; it verifies the Svix signature
// over the raw body, maps the event to a campaign, and records it idempotently.

import { env } from "cloudflare:workers";
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import worker from "../../worker/index";

const ORIGIN = "https://coloradoai.us";
// base64("testsecret"), matching RESEND_WEBHOOK_SECRET in vitest.config.ts.
const SECRET_B64 = "dGVzdHNlY3JldA==";

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function bytesToB64(buf: ArrayBuffer): string {
  const arr = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin);
}

async function svixSign(id: string, ts: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    b64ToBytes(SECRET_B64),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${body}`));
  return `v1,${bytesToB64(sig)}`;
}

// POST a webhook. Signs over (id, ts, body) by default; pass `sig` to forge a
// bad signature. `ts` defaults to now so the replay guard passes.
async function post(opts: {
  body: string;
  id?: string;
  ts?: string;
  sig?: string;
}): Promise<Response> {
  const id = opts.id ?? "msg_1";
  const ts = opts.ts ?? String(Math.floor(Date.now() / 1000));
  const sig = opts.sig ?? (await svixSign(id, ts, opts.body));
  const ctx = createExecutionContext();
  const res = await worker.fetch(
    new Request(`${ORIGIN}/api/resend-webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "svix-id": id,
        "svix-timestamp": ts,
        "svix-signature": sig,
      },
      body: opts.body,
    }),
    env,
    ctx,
  );
  await waitOnExecutionContext(ctx);
  return res;
}

const TAG = [{ name: "campaign_id", value: "launch-2026-06" }];

function eventBody(type: string, extra: Record<string, unknown> = {}): string {
  return JSON.stringify({
    type,
    created_at: "2026-06-29T18:00:00.000Z",
    data: {
      email_id: "re_x",
      to: ["c0@example.com"],
      created_at: "2026-06-29T18:00:01.000Z",
      ...extra,
    },
  });
}

async function eventCount(): Promise<number> {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM campaign_events").first<{ n: number }>();
  return row?.n ?? 0;
}

// Seed an opted-in subscriber so the suppression write-back has a row to flip.
async function seedSubscriber(email: string, status = "subscribed"): Promise<void> {
  await env.DB.prepare(
    "INSERT INTO subscribers (email, status, unsub_token) VALUES (?, ?, ?)",
  )
    .bind(email, status, `tok_${email}`)
    .run();
}

async function subscriberRow(
  email: string,
): Promise<{ status: string; suppressed_at: string | null; bounce_reason: string | null } | null> {
  return env.DB.prepare(
    "SELECT status, suppressed_at, bounce_reason FROM subscribers WHERE email = ?",
  )
    .bind(email)
    .first<{ status: string; suppressed_at: string | null; bounce_reason: string | null }>();
}

describe("POST /api/resend-webhook", () => {
  beforeEach(async () => {
    await env.DB.prepare("DELETE FROM campaign_events").run();
    await env.DB.prepare("DELETE FROM campaign_sends").run();
    await env.DB.prepare("DELETE FROM subscribers").run();
  });
  afterEach(async () => {
    await env.DB.prepare("DELETE FROM campaign_events").run();
    await env.DB.prepare("DELETE FROM campaign_sends").run();
    await env.DB.prepare("DELETE FROM subscribers").run();
  });

  it("rejects a forged signature with 401 and records nothing", async () => {
    const res = await post({ id: "msg_x", body: eventBody("email.delivered", { tags: TAG }), sig: "v1,not-the-sig" });
    expect(res.status).toBe(401);
    expect(await eventCount()).toBe(0);
  });

  it("rejects a tampered body (signature over the original) with 401", async () => {
    const id = "msg_t";
    const ts = String(Math.floor(Date.now() / 1000));
    const original = eventBody("email.delivered", { tags: TAG });
    const sig = await svixSign(id, ts, original);
    const tampered = original.replace("c0@example.com", "evil@example.com");
    const res = await post({ id, ts, body: tampered, sig });
    expect(res.status).toBe(401);
    expect(await eventCount()).toBe(0);
  });

  it("rejects a stale timestamp (replay guard) with 401", async () => {
    const oldTs = String(Math.floor(Date.now() / 1000) - 3600);
    const res = await post({ id: "msg_old", ts: oldTs, body: eventBody("email.delivered", { tags: TAG }) });
    expect(res.status).toBe(401);
    expect(await eventCount()).toBe(0);
  });

  it("records a delivered event mapped by the campaign_id tag", async () => {
    const res = await post({ id: "msg_d", body: eventBody("email.delivered", { tags: TAG }) });
    expect(res.status).toBe(200);
    const row = await env.DB.prepare(
      "SELECT campaign_id, email, event_type FROM campaign_events WHERE event_id='msg_d'",
    ).first<{ campaign_id: string; email: string; event_type: string }>();
    expect(row).toEqual({ campaign_id: "launch-2026-06", email: "c0@example.com", event_type: "delivered" });
  });

  it("captures the link on a clicked event", async () => {
    const body = eventBody("email.clicked", {
      tags: TAG,
      click: { link: "https://coloradoai.us/framework/" },
    });
    const res = await post({ id: "msg_c", body });
    expect(res.status).toBe(200);
    const row = await env.DB.prepare(
      "SELECT event_type, link_url FROM campaign_events WHERE event_id='msg_c'",
    ).first<{ event_type: string; link_url: string }>();
    expect(row?.event_type).toBe("clicked");
    expect(row?.link_url).toBe("https://coloradoai.us/framework/");
  });

  it("is idempotent: a retry with the same svix-id collapses to one row", async () => {
    const body = eventBody("email.opened", { tags: TAG });
    await post({ id: "msg_same", body });
    await post({ id: "msg_same", body });
    expect(await eventCount()).toBe(1);
  });

  it("falls back to the recipient's latest send when no tag is present", async () => {
    await env.DB.prepare(
      "INSERT INTO campaign_sends (campaign_id, email, status, sent_at) VALUES ('launch-2026-06','c0@example.com','sent',datetime('now'))",
    ).run();
    const res = await post({ id: "msg_b", body: eventBody("email.bounced") });
    expect(res.status).toBe(200);
    const row = await env.DB.prepare(
      "SELECT campaign_id, event_type FROM campaign_events WHERE event_id='msg_b'",
    ).first<{ campaign_id: string; event_type: string }>();
    expect(row).toEqual({ campaign_id: "launch-2026-06", event_type: "bounced" });
  });

  it("200-ignores a non-email event type without recording", async () => {
    const res = await post({ id: "msg_ct", body: JSON.stringify({ type: "contact.created", data: { id: "x" } }) });
    expect(res.status).toBe(200);
    expect(await eventCount()).toBe(0);
  });

  it("200-acknowledges an unmappable recipient without recording", async () => {
    // No tag and no campaign_sends row for this address: nothing to attribute to.
    const res = await post({ id: "msg_u", body: eventBody("email.delivered") });
    expect(res.status).toBe(200);
    expect(await eventCount()).toBe(0);
  });

  it("suppresses a subscriber on a Permanent (hard) bounce", async () => {
    await seedSubscriber("c0@example.com");
    const body = eventBody("email.bounced", {
      tags: TAG,
      bounce: { type: "Permanent", subType: "NoEmail", message: "550 5.1.1 user unknown" },
    });
    const res = await post({ id: "msg_hard", body });
    expect(res.status).toBe(200);
    const row = await subscriberRow("c0@example.com");
    expect(row?.status).toBe("bounced");
    expect(row?.suppressed_at).not.toBeNull();
    expect(row?.bounce_reason).toBe("NoEmail: 550 5.1.1 user unknown");
    // And it is thereby excluded from the send selection (status='subscribed' only).
    const stillSubscribed = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM subscribers WHERE email='c0@example.com' AND status='subscribed'",
    ).first<{ n: number }>();
    expect(stillSubscribed?.n).toBe(0);
  });

  it("leaves a subscriber subscribed on a Transient (soft) bounce", async () => {
    await seedSubscriber("c0@example.com");
    const body = eventBody("email.bounced", {
      tags: TAG,
      bounce: { type: "Transient", subType: "MailboxFull" },
    });
    const res = await post({ id: "msg_soft", body });
    expect(res.status).toBe(200);
    const row = await subscriberRow("c0@example.com");
    expect(row?.status).toBe("subscribed");
    expect(row?.suppressed_at).toBeNull();
  });

  // Helper: one soft (Transient) bounce for c0@example.com with the given event id.
  const softBounce = (id: string): Promise<Response> =>
    post({ id, body: eventBody("email.bounced", { tags: TAG, bounce: { type: "Transient", subType: "MailboxFull" } }) });

  it("suppresses a subscriber only after 3 distinct soft (Transient) bounces", async () => {
    await seedSubscriber("c0@example.com");
    await softBounce("soft_1");
    expect((await subscriberRow("c0@example.com"))?.status).toBe("subscribed");
    await softBounce("soft_2");
    expect((await subscriberRow("c0@example.com"))?.status).toBe("subscribed");
    await softBounce("soft_3");
    const row = await subscriberRow("c0@example.com");
    expect(row?.status).toBe("bounced");
    expect(row?.suppressed_at).not.toBeNull();
    expect(row?.bounce_reason).toBe("soft bounce x3");
  });

  it("does not advance the soft-bounce threshold on a retried event (idempotent count)", async () => {
    await seedSubscriber("c0@example.com");
    // The same event id delivered three times is one distinct soft bounce.
    await softBounce("soft_same");
    await softBounce("soft_same");
    await softBounce("soft_same");
    expect((await subscriberRow("c0@example.com"))?.status).toBe("subscribed");
    expect(await eventCount()).toBe(1);
  });

  it("suppresses a subscriber on a spam complaint", async () => {
    await seedSubscriber("c0@example.com");
    const res = await post({ id: "msg_spam", body: eventBody("email.complained", { tags: TAG }) });
    expect(res.status).toBe(200);
    const row = await subscriberRow("c0@example.com");
    expect(row?.status).toBe("complained");
    expect(row?.suppressed_at).not.toBeNull();
    expect(row?.bounce_reason).toBe("spam complaint");
  });

  it("does not override an already-unsubscribed subscriber on a hard bounce", async () => {
    await seedSubscriber("c0@example.com", "unsubscribed");
    const body = eventBody("email.bounced", { tags: TAG, bounce: { type: "Permanent" } });
    const res = await post({ id: "msg_unsub", body });
    expect(res.status).toBe(200);
    const row = await subscriberRow("c0@example.com");
    expect(row?.status).toBe("unsubscribed");
    expect(row?.suppressed_at).toBeNull();
  });

  it("hard-bounces for an address not on the list still 200 and record the event", async () => {
    // No subscriber row: the suppression UPDATE is a no-op, but the event is logged.
    const body = eventBody("email.bounced", { tags: TAG, bounce: { type: "Permanent" } });
    const res = await post({ id: "msg_nolist", body });
    expect(res.status).toBe(200);
    expect(await eventCount()).toBe(1);
  });
});
