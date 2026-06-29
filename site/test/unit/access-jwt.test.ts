// Unit tests for the claim-validation half of verifyAccessJwt. Every case here
// is rejected BEFORE the JWKS network fetch (malformed token, wrong alg, wrong
// issuer/audience, expired), so these run in the plain-Node "unit" project with
// no network. The signature-verification path (which fetches the JWKS) is covered
// end to end in test/worker/campaign-stats.test.ts with a real keypair + MSW.

import { describe, expect, it } from "vitest";

import { verifyAccessJwt, type AccessConfig } from "../../worker/lib/access-jwt";

const CONFIG: AccessConfig = { teamDomain: "testteam.cloudflareaccess.com", aud: "test-aud" };
const NOW = 1_750_000_000;

function b64url(obj: unknown): string {
  return Buffer.from(JSON.stringify(obj)).toString("base64url");
}
function token(header: object, payload: object, sig = "dummysig"): string {
  return `${b64url(header)}.${b64url(payload)}.${sig}`;
}

const HEADER = { alg: "RS256", kid: "k1", typ: "JWT" };
const PAYLOAD = {
  iss: "https://testteam.cloudflareaccess.com",
  aud: ["test-aud"],
  exp: NOW + 600,
  email: "paul@coloradoai.us",
};

describe("verifyAccessJwt claim checks (no network)", () => {
  it("rejects an empty token", async () => {
    expect(await verifyAccessJwt("", CONFIG, NOW)).toBeNull();
  });

  it("rejects a malformed token (not three parts)", async () => {
    expect(await verifyAccessJwt("a.b", CONFIG, NOW)).toBeNull();
  });

  it("rejects a non-RS256 algorithm", async () => {
    expect(await verifyAccessJwt(token({ alg: "HS256", kid: "k1" }, PAYLOAD), CONFIG, NOW)).toBeNull();
  });

  it("rejects a missing kid", async () => {
    expect(await verifyAccessJwt(token({ alg: "RS256" }, PAYLOAD), CONFIG, NOW)).toBeNull();
  });

  it("rejects a wrong issuer", async () => {
    const t = token(HEADER, { ...PAYLOAD, iss: "https://evil.cloudflareaccess.com" });
    expect(await verifyAccessJwt(t, CONFIG, NOW)).toBeNull();
  });

  it("rejects an audience array that excludes our AUD", async () => {
    expect(await verifyAccessJwt(token(HEADER, { ...PAYLOAD, aud: ["other-aud"] }), CONFIG, NOW)).toBeNull();
  });

  it("rejects an expired token", async () => {
    expect(await verifyAccessJwt(token(HEADER, { ...PAYLOAD, exp: NOW - 1 }), CONFIG, NOW)).toBeNull();
  });

  it("rejects a token with no exp claim", async () => {
    const { exp, ...noExp } = PAYLOAD;
    void exp;
    expect(await verifyAccessJwt(token(HEADER, noExp), CONFIG, NOW)).toBeNull();
  });

  it("fails closed when the config is incomplete", async () => {
    expect(await verifyAccessJwt(token(HEADER, PAYLOAD), { teamDomain: "", aud: "x" }, NOW)).toBeNull();
    expect(await verifyAccessJwt(token(HEADER, PAYLOAD), { teamDomain: "t", aud: "" }, NOW)).toBeNull();
  });
});
