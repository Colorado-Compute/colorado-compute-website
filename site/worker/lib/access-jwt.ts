// Cloudflare Access JWT verification for the Access-gated endpoints (the campaign
// dashboard stats API). Cloudflare Access injects a signed JWT in the
// `Cf-Access-Jwt-Assertion` header on every request to a gated route; we verify
// it in the Worker so the endpoint is safe even if an Access path rule has a gap.
// Web Crypto only, no JWT dependency, the same posture as lib/webhook.ts.
//
// Verified against Cloudflare docs (and the official mcp-access-self-hosted
// example): the token is RS256; claims include `iss` (the team domain URL),
// `aud` (an ARRAY of AUD tags), `exp`, and `email`. The team's public keys are a
// standard JWKS at `https://<team>.cloudflareaccess.com/cdn-cgi/access/certs`.

// Refetch the team's public keys at most hourly (per isolate). Cloudflare rotates
// signing keys; a kid miss also forces an immediate refetch (see below).
const JWKS_TTL_SECONDS = 60 * 60;

export interface AccessConfig {
  teamDomain: string; // bare "<team>.cloudflareaccess.com" (no scheme)
  aud: string; // the Access application's AUD tag
}

export interface AccessIdentity {
  email: string;
}

interface Jwk {
  kid: string;
  kty: string;
  n: string;
  e: string;
}

// Module-level JWKS cache (per isolate), keyed by team domain so a config change
// can never serve stale keys for the wrong team.
let jwksCache: { teamDomain: string; keys: Jwk[]; fetchedAt: number } | null = null;

function base64UrlToString(b64url: string): string {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
  return atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
}

function base64UrlToBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const bin = base64UrlToString(b64url);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function fetchJwks(teamDomain: string, nowSeconds: number): Promise<Jwk[]> {
  if (
    jwksCache &&
    jwksCache.teamDomain === teamDomain &&
    nowSeconds - jwksCache.fetchedAt < JWKS_TTL_SECONDS
  ) {
    return jwksCache.keys;
  }
  const res = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error(`JWKS fetch failed: ${res.status}`);
  const body = (await res.json()) as { keys?: Jwk[] };
  const keys = Array.isArray(body.keys) ? body.keys : [];
  jwksCache = { teamDomain, keys, fetchedAt: nowSeconds };
  return keys;
}

// Verify a Cloudflare Access JWT. Returns the identity on success, or null on ANY
// failure (malformed token, wrong alg, wrong issuer/audience, expired, missing
// signing key, bad signature, or a JWKS fetch error). Claim checks run BEFORE the
// network fetch, so an obviously-bad token never touches the JWKS endpoint.
// `nowSeconds` is injected so the expiry check is testable without clock mocking.
export async function verifyAccessJwt(
  token: string,
  config: AccessConfig,
  nowSeconds: number,
): Promise<AccessIdentity | null> {
  if (!token || !config.teamDomain || !config.aud) return null;

  // Accept the team domain either bare ("team.cloudflareaccess.com") or as a URL
  // ("https://team.cloudflareaccess.com/"), since Cloudflare's own docs use the
  // URL form while our config uses the bare host. Normalizing both here, plus the
  // issuer's trailing slash below, prevents a config-form mismatch from rejecting
  // every valid token.
  const teamBase = config.teamDomain.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  if (!teamBase) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;

  let header: { alg?: string; kid?: string };
  let payload: { iss?: string; aud?: unknown; exp?: unknown; email?: unknown };
  try {
    header = JSON.parse(base64UrlToString(headerB64));
    payload = JSON.parse(base64UrlToString(payloadB64));
  } catch {
    return null;
  }
  if (header.alg !== "RS256" || !header.kid) return null;

  // Cheap claim checks first (issuer, audience membership, expiry), so a bad
  // token is rejected without a JWKS fetch.
  if (typeof payload.iss !== "string" || payload.iss.replace(/\/+$/, "") !== `https://${teamBase}`) {
    return null;
  }
  const aud = Array.isArray(payload.aud)
    ? payload.aud
    : typeof payload.aud === "string"
      ? [payload.aud]
      : [];
  if (!aud.includes(config.aud)) return null;
  if (typeof payload.exp !== "number" || payload.exp <= nowSeconds) return null;

  // Resolve the signing key by kid; on a miss, bust the cache and refetch once to
  // survive a key rotation.
  let jwk: Jwk | undefined;
  try {
    let keys = await fetchJwks(teamBase, nowSeconds);
    jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) {
      jwksCache = null;
      keys = await fetchJwks(teamBase, nowSeconds);
      jwk = keys.find((k) => k.kid === header.kid);
    }
  } catch {
    return null;
  }
  if (!jwk) return null;

  let valid: boolean;
  try {
    const key = await crypto.subtle.importKey(
      "jwk",
      { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    valid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      base64UrlToBytes(sigB64),
      new TextEncoder().encode(`${headerB64}.${payloadB64}`),
    );
  } catch {
    return null;
  }
  if (!valid) return null;

  return { email: typeof payload.email === "string" ? payload.email : "" };
}
