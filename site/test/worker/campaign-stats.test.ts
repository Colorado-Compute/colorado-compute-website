// Worker integration tests for GET /api/campaign/stats. Runs in the Cloudflare
// pool with a real in-memory D1 (campaign_sends + campaign_events + subscribers).
// A real RSA keypair is generated in workerd; its public JWK is served as the
// team JWKS via MSW, and the tests sign genuine Access JWTs with the private key,
// so the full RS256 verification path is exercised offline. ACCESS_TEAM_DOMAIN and
// ACCESS_AUD come from vitest.config.ts.

import { env } from "cloudflare:workers";
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import worker from "../../worker/index";
import { server } from "./server";

const ORIGIN = "https://coloradoai.us";
const TEAM = "testteam.cloudflareaccess.com"; // matches ACCESS_TEAM_DOMAIN in vitest.config.ts
const AUD = "test-aud-tag"; // matches ACCESS_AUD in vitest.config.ts
const ISS = `https://${TEAM}`;
const KID = "test-kid-1";
const CAMPAIGN = "launch-2026-06";

let privateKey: CryptoKey;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let publicJwk: any;

function b64url(bytes: ArrayBuffer): string {
  const arr = new Uint8Array(bytes);
  let bin = "";
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlJson(obj: unknown): string {
  return b64url(new TextEncoder().encode(JSON.stringify(obj)).buffer as ArrayBuffer);
}

async function signJwt(payload: object): Promise<string> {
  const header = b64urlJson({ alg: "RS256", kid: KID, typ: "JWT" });
  const body = b64urlJson(payload);
  const sig = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(`${header}.${body}`),
  );
  return `${header}.${body}.${b64url(sig)}`;
}

function validPayload(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    iss: ISS,
    aud: [AUD],
    exp: Math.floor(Date.now() / 1000) + 600,
    email: "paul@coloradoai.us",
    ...over,
  };
}

async function get(opts: { jwt?: string; campaign?: string; detail?: boolean } = {}): Promise<Response> {
  const headers: Record<string, string> = {};
  if (opts.jwt) headers["Cf-Access-Jwt-Assertion"] = opts.jwt;
  const qs = `campaign=${encodeURIComponent(opts.campaign ?? CAMPAIGN)}${opts.detail ? "&detail=1" : ""}`;
  const ctx = createExecutionContext();
  const res = await worker.fetch(
    new Request(`${ORIGIN}/api/campaign/stats?${qs}`, { method: "GET", headers }),
    env,
    ctx,
  );
  await waitOnExecutionContext(ctx);
  return res;
}

async function clearAll(): Promise<void> {
  await env.DB.prepare("DELETE FROM subscribers").run();
  await env.DB.prepare("DELETE FROM campaign_sends").run();
  await env.DB.prepare("DELETE FROM campaign_events").run();
}

// a,b subscribed; c unsubscribed (and was sent this campaign). campaign_sends:
// a,b,c sent plus d failed. events: delivered a,b; bounced c; a opened twice
// (unique 1, total 2); a,b each clicked the same link.
async function seed(): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO subscribers (email, status, unsub_token, created_at) VALUES
       ('a@x.co','subscribed','t1',datetime('now')),
       ('b@x.co','subscribed','t2',datetime('now')),
       ('c@x.co','unsubscribed','t3',datetime('now'))`,
  ).run();
  await env.DB.prepare(
    `INSERT INTO campaign_sends (campaign_id, email, status, sent_at) VALUES
       ('${CAMPAIGN}','a@x.co','sent','2026-06-29 16:00:00'),
       ('${CAMPAIGN}','b@x.co','sent','2026-06-29 16:30:00'),
       ('${CAMPAIGN}','c@x.co','sent','2026-06-29 17:00:00'),
       ('${CAMPAIGN}','d@x.co','failed','2026-06-29 17:00:05')`,
  ).run();
  await env.DB.prepare(
    `INSERT INTO campaign_events (event_id, campaign_id, email, event_type, occurred_at, link_url) VALUES
       ('e1','${CAMPAIGN}','a@x.co','delivered','2026-06-29 16:01:00',NULL),
       ('e2','${CAMPAIGN}','b@x.co','delivered','2026-06-29 16:31:00',NULL),
       ('e3','${CAMPAIGN}','c@x.co','bounced','2026-06-29 17:01:00',NULL),
       ('e4','${CAMPAIGN}','a@x.co','opened','2026-06-29 16:02:00',NULL),
       ('e5','${CAMPAIGN}','a@x.co','opened','2026-06-29 16:05:00',NULL),
       ('e6','${CAMPAIGN}','a@x.co','clicked','2026-06-29 16:03:00','https://coloradoai.us/framework/'),
       ('e7','${CAMPAIGN}','b@x.co','clicked','2026-06-29 16:33:00','https://coloradoai.us/framework/')`,
  ).run();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

beforeAll(async () => {
  const pair = (await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  privateKey = pair.privateKey;
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  publicJwk = { ...jwk, kid: KID, alg: "RS256", use: "sig" };
});

beforeEach(async () => {
  server.use(http.get(`https://${TEAM}/cdn-cgi/access/certs`, () => HttpResponse.json({ keys: [publicJwk] })));
  await clearAll();
});
afterEach(clearAll);
afterAll(clearAll);

describe("GET /api/campaign/stats (auth)", () => {
  it("returns 401 with no Access JWT", async () => {
    const res = await get();
    expect(res.status).toBe(401);
  });

  it("returns 401 for an expired JWT", async () => {
    const jwt = await signJwt(validPayload({ exp: Math.floor(Date.now() / 1000) - 1 }));
    expect((await get({ jwt })).status).toBe(401);
  });

  it("returns 401 for a JWT with the wrong audience", async () => {
    const jwt = await signJwt(validPayload({ aud: ["someone-elses-aud"] }));
    expect((await get({ jwt })).status).toBe(401);
  });

  it("returns 401 for a tampered signature", async () => {
    const jwt = await signJwt(validPayload());
    const bad = jwt.slice(0, -2) + (jwt.endsWith("AA") ? "BB" : "AA");
    expect((await get({ jwt: bad })).status).toBe(401);
  });

  it("returns 401 for an unknown signing key (kid not in JWKS)", async () => {
    // Sign with the real key but advertise a kid the JWKS does not contain.
    const header = b64urlJson({ alg: "RS256", kid: "no-such-kid", typ: "JWT" });
    const body = b64urlJson(validPayload());
    const sig = await crypto.subtle.sign(
      "RSASSA-PKCS1-v1_5",
      privateKey,
      new TextEncoder().encode(`${header}.${body}`),
    );
    const jwt = `${header}.${body}.${b64url(sig)}`;
    expect((await get({ jwt })).status).toBe(401);
  });

  it("accepts an issuer with a trailing slash (issuer-format tolerance)", async () => {
    const jwt = await signJwt(validPayload({ iss: `${ISS}/` }));
    expect((await get({ jwt })).status).toBe(200);
  });
});

describe("GET /api/campaign/stats (aggregation)", () => {
  it("rejects an unknown campaign with 400", async () => {
    const jwt = await signJwt(validPayload());
    const res = await get({ jwt, campaign: "no-such-campaign" });
    expect(res.status).toBe(400);
    expect(((await res.json()) as Json).error).toBe("unknown campaign");
  });

  it("returns correct totals, rates, flags, links, and chart", async () => {
    await seed();
    const jwt = await signJwt(validPayload());
    const res = await get({ jwt });
    expect(res.status).toBe(200);
    const data = (await res.json()) as Json;

    expect(data.viewer).toBe("paul@coloradoai.us");
    expect(data.totals).toMatchObject({
      subscribed: 2,
      sent: 3,
      failed: 1,
      remaining: 0,
      delivered: 2,
      bounced: 1,
      complained: 0,
      uniqueOpens: 1,
      totalOpens: 2,
      uniqueClicks: 2,
      totalClicks: 2,
      unsubscribed: 1,
    });
    expect(data.rates.deliveryRate).toBeCloseTo(2 / 3, 5);
    expect(data.rates.openRate).toBeCloseTo(1 / 2, 5); // unique opens over delivered
    expect(data.rates.clickRate).toBeCloseTo(2 / 2, 5);
    expect(data.flags.bounceHigh).toBe(true); // 1/3 over 2%
    expect(data.flags.complaintHigh).toBe(false);
    expect(data.topLinks).toEqual([{ url: "https://coloradoai.us/framework/", clicks: 2 }]);
    expect(data.sendsByHour).toEqual([
      { hour: "2026-06-29 16", sent: 2 },
      { hour: "2026-06-29 17", sent: 1 },
    ]);
    expect(data.recipients).toBeUndefined(); // no detail flag
  });

  it("includes per-recipient lists with detail=1", async () => {
    await seed();
    const jwt = await signJwt(validPayload());
    const data = (await (await get({ jwt, detail: true })).json()) as Json;
    expect(data.recipients.opened).toEqual(["a@x.co"]);
    expect(data.recipients.clicked).toEqual(["a@x.co", "b@x.co"]);
    expect(data.recipients.bounced).toEqual(["c@x.co"]);
    expect(data.recipients.unsubscribed).toEqual(["c@x.co"]);
  });
});
