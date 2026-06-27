// Worker integration tests for /api/unsubscribe (RFC 8058 one-click). Runs in
// the Cloudflare pool with a real in-memory D1 (subscribers table from 0004).
// GET is the human link, POST is the mail-client one-click; both flip status by
// token and must always succeed for compliance.

import { env, exports } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const ORIGIN = "https://coloradoai.us";

async function seed(token: string, status = "subscribed"): Promise<void> {
  await env.DB.prepare(
    `INSERT OR REPLACE INTO subscribers
       (email, first_name, last_name, source_lists, status, unsub_token, created_at)
     VALUES (?, 'Test', '', 'list1', ?, ?, datetime('now'))`,
  )
    .bind(`u-${token}@example.com`, status, token)
    .run();
}

async function statusOf(token: string): Promise<string | null> {
  const row = await env.DB.prepare("SELECT status FROM subscribers WHERE unsub_token = ?")
    .bind(token)
    .first<{ status: string }>();
  return row?.status ?? null;
}

async function clearSubs(): Promise<void> {
  await env.DB.prepare("DELETE FROM subscribers").run();
}

function get(token: string): Promise<Response> {
  return exports.default.fetch(
    new Request(`${ORIGIN}/api/unsubscribe?token=${encodeURIComponent(token)}`, { method: "GET" }),
  );
}

function post(token: string): Promise<Response> {
  return exports.default.fetch(
    new Request(`${ORIGIN}/api/unsubscribe?token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "List-Unsubscribe=One-Click",
    }),
  );
}

describe("/api/unsubscribe", () => {
  beforeEach(clearSubs);
  afterEach(clearSubs);

  it("GET flips a subscribed row and renders an HTML confirmation page", async () => {
    await seed("tokA");
    const res = await get("tokA");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect((await res.text()).toLowerCase()).toContain("unsubscribed");
    expect(await statusOf("tokA")).toBe("unsubscribed");
  });

  it("POST one-click flips status and returns an empty 200", async () => {
    await seed("tokB");
    const res = await post("tokB");
    expect(res.status).toBe(200);
    expect(await statusOf("tokB")).toBe("unsubscribed");
  });

  it("is idempotent: an already-unsubscribed token stays unsubscribed", async () => {
    await seed("tokC", "unsubscribed");
    const res = await get("tokC");
    expect(res.status).toBe(200);
    expect(await statusOf("tokC")).toBe("unsubscribed");
  });

  it("an unknown token still returns success and changes nothing (no token leak)", async () => {
    await seed("real");
    const res = await get("does-not-exist");
    expect(res.status).toBe(200);
    expect(await statusOf("real")).toBe("subscribed");
  });

  it("a missing token shows the incomplete-link page", async () => {
    const res = await exports.default.fetch(
      new Request(`${ORIGIN}/api/unsubscribe`, { method: "GET" }),
    );
    expect(res.status).toBe(200);
    expect((await res.text()).toLowerCase()).toContain("incomplete");
  });

  it("applies the standard security headers", async () => {
    await seed("tokH");
    const res = await get("tokH");
    expect(res.headers.get("content-security-policy")).toBeTruthy();
  });
});
