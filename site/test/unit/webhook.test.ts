// Unit tests for the pure Resend webhook helpers (signature verification + event
// parsing). Web Crypto and atob/btoa exist in Node 18+, so these run in the
// plain-Node "unit" project. The handler itself is exercised end to end against
// a real in-memory D1 in test/worker/resend-webhook.test.ts.

import { describe, expect, it } from "vitest";

import { parseResendEvent, verifyWebhookSignature, type SvixHeaders } from "../../worker/lib/webhook";

// Matches RESEND_WEBHOOK_SECRET in vitest.config.ts: base64("testsecret").
const SECRET_B64 = "dGVzdHNlY3JldA==";
const SECRET = `whsec_${SECRET_B64}`;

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

// Produce the base64 HMAC a real Svix sender would put after "v1,".
async function svixSign(id: string, ts: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    b64ToBytes(SECRET_B64),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${body}`));
  return bytesToB64(sig);
}

describe("verifyWebhookSignature", () => {
  const now = 1_750_000_000;
  const headers = (over: Partial<SvixHeaders> = {}): SvixHeaders => ({
    id: "msg_1",
    timestamp: String(now),
    signature: "",
    ...over,
  });

  it("accepts a correct signature", async () => {
    const body = '{"hello":"world"}';
    const sig = await svixSign("msg_1", String(now), body);
    expect(await verifyWebhookSignature(SECRET, headers({ signature: `v1,${sig}` }), body, now)).toBe(true);
  });

  it("accepts the secret without the whsec_ prefix", async () => {
    const body = "x";
    const sig = await svixSign("msg_1", String(now), body);
    expect(await verifyWebhookSignature(SECRET_B64, headers({ signature: `v1,${sig}` }), body, now)).toBe(true);
  });

  it("accepts a multi-entry signature header when one entry matches", async () => {
    const body = "x";
    const sig = await svixSign("msg_1", String(now), body);
    expect(
      await verifyWebhookSignature(SECRET, headers({ signature: `v1,AAAA v1,${sig}` }), body, now),
    ).toBe(true);
  });

  it("rejects a tampered body", async () => {
    const sig = await svixSign("msg_1", String(now), "original");
    expect(await verifyWebhookSignature(SECRET, headers({ signature: `v1,${sig}` }), "tampered", now)).toBe(false);
  });

  it("rejects a timestamp outside the tolerance window (replay guard)", async () => {
    const body = "x";
    const sig = await svixSign("msg_1", String(now), body);
    expect(await verifyWebhookSignature(SECRET, headers({ signature: `v1,${sig}` }), body, now + 3600)).toBe(false);
  });

  it("fails closed when the secret is empty", async () => {
    const body = "x";
    const sig = await svixSign("msg_1", String(now), body);
    expect(await verifyWebhookSignature("", headers({ signature: `v1,${sig}` }), body, now)).toBe(false);
  });

  it("rejects missing svix headers", async () => {
    expect(
      await verifyWebhookSignature(SECRET, { id: "", timestamp: String(now), signature: "v1,x" }, "x", now),
    ).toBe(false);
  });
});

describe("parseResendEvent", () => {
  it("parses a delivered event with an array tag", () => {
    expect(
      parseResendEvent({
        type: "email.delivered",
        created_at: "T0",
        data: {
          to: ["a@b.co"],
          created_at: "T1",
          tags: [{ name: "campaign_id", value: "launch-2026-06" }],
        },
      }),
    ).toEqual({
      eventType: "delivered",
      email: "a@b.co",
      occurredAt: "T1",
      campaignId: "launch-2026-06",
      linkUrl: null,
      bounceType: null,
      bounceReason: null,
    });
  });

  it("surfaces the bounce type and subType:message reason for a hard bounce", () => {
    const e = parseResendEvent({
      type: "email.bounced",
      data: {
        to: ["a@b.co"],
        created_at: "T",
        bounce: { type: "Permanent", subType: "NoEmail", message: "550 5.1.1 user unknown" },
      },
    });
    expect(e?.bounceType).toBe("Permanent");
    expect(e?.bounceReason).toBe("NoEmail: 550 5.1.1 user unknown");
  });

  it("reports a soft bounce as Transient so the handler leaves it subscribed", () => {
    const e = parseResendEvent({
      type: "email.bounced",
      data: { to: ["a@b.co"], created_at: "T", bounce: { type: "Transient", subType: "MailboxFull" } },
    });
    expect(e?.bounceType).toBe("Transient");
    expect(e?.bounceReason).toBe("MailboxFull");
  });

  it("leaves bounceType/bounceReason null for non-bounce events and bounces with no bounce object", () => {
    const delivered = parseResendEvent({ type: "email.delivered", data: { to: ["a@b.co"], created_at: "T" } });
    expect(delivered?.bounceType).toBeNull();
    expect(delivered?.bounceReason).toBeNull();
    const bareBounce = parseResendEvent({ type: "email.bounced", data: { to: ["a@b.co"], created_at: "T" } });
    expect(bareBounce?.bounceType).toBeNull();
    expect(bareBounce?.bounceReason).toBeNull();
  });

  it("reads a string recipient and an object-map tag", () => {
    const e = parseResendEvent({
      type: "email.opened",
      data: { to: "a@b.co", created_at: "T", tags: { campaign_id: "x" } },
    });
    expect(e?.email).toBe("a@b.co");
    expect(e?.campaignId).toBe("x");
  });

  it("captures the link on a clicked event", () => {
    const e = parseResendEvent({
      type: "email.clicked",
      data: { to: ["a@b.co"], created_at: "T", click: { link: "https://coloradoai.us/framework/" } },
    });
    expect(e?.eventType).toBe("clicked");
    expect(e?.linkUrl).toBe("https://coloradoai.us/framework/");
  });

  it("leaves campaignId null when no tag is present", () => {
    const e = parseResendEvent({ type: "email.bounced", data: { to: ["a@b.co"], created_at: "T" } });
    expect(e?.campaignId).toBeNull();
  });

  it("returns null for a non-email event", () => {
    expect(parseResendEvent({ type: "contact.created", data: {} })).toBeNull();
  });

  it("returns null when there is no recipient", () => {
    expect(parseResendEvent({ type: "email.delivered", data: {} })).toBeNull();
  });

  it("returns null for non-object input", () => {
    expect(parseResendEvent("nope")).toBeNull();
    expect(parseResendEvent(null)).toBeNull();
  });
});
