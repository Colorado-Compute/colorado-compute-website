// Resend webhook ingestion helpers, used by POST /api/resend-webhook in index.ts.
// Resend signs webhooks with Svix; we verify the signature with Web Crypto rather
// than pulling in the `svix` package, the same dependency-free posture as the
// rest of the Worker. Pure and runtime-agnostic (Web Crypto + atob/btoa exist in
// both workerd and Node 18+), so both halves unit-test in plain Node.
//
// Verification (Svix scheme):
//   signed content = `${svix-id}.${svix-timestamp}.${rawBody}`
//   signature      = base64( HMAC-SHA256( base64decode(secret minus "whsec_"), signedContent ) )
//   the svix-signature header is a space-delimited list of `v1,<sig>` entries;
//   the body must be the RAW request text (re-stringified JSON breaks the sig).

// Reject timestamps more than this far from now, to blunt replay of a captured
// request. Svix's own default tolerance.
const WEBHOOK_TOLERANCE_SECONDS = 5 * 60;

export interface SvixHeaders {
  id: string;
  timestamp: string;
  signature: string;
}

// Pull the three Svix headers off a request into a plain object.
export function svixHeaders(request: Request): SvixHeaders {
  return {
    id: request.headers.get("svix-id") ?? "",
    timestamp: request.headers.get("svix-timestamp") ?? "",
    signature: request.headers.get("svix-signature") ?? "",
  };
}

// Returns a Uint8Array explicitly backed by a (non-shared) ArrayBuffer so it
// satisfies crypto.subtle's BufferSource parameter under the newer TS lib types.
function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function bytesToBase64(buf: ArrayBuffer): string {
  const arr = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin);
}

// Length-independent-leak-resistant string compare (both are fixed-length base64
// HMACs, so the early length return reveals nothing useful).
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

// Verify a Svix-signed webhook. `nowSeconds` is injected so the timestamp guard
// is testable without clock mocking. Returns true only when a header signature
// entry matches and the timestamp is within tolerance. Never throws.
export async function verifyWebhookSignature(
  secret: string,
  headers: SvixHeaders,
  body: string,
  nowSeconds: number,
): Promise<boolean> {
  if (!secret || !headers.id || !headers.timestamp || !headers.signature) return false;

  const ts = Number(headers.timestamp);
  if (!Number.isFinite(ts) || Math.abs(nowSeconds - ts) > WEBHOOK_TOLERANCE_SECONDS) return false;

  const rawSecret = secret.startsWith("whsec_") ? secret.slice("whsec_".length) : secret;
  let keyBytes: Uint8Array<ArrayBuffer>;
  try {
    keyBytes = base64ToBytes(rawSecret);
  } catch {
    return false;
  }

  let expected: string;
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      keyBytes,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${headers.id}.${headers.timestamp}.${body}`));
    expected = bytesToBase64(sig);
  } catch {
    return false;
  }

  // Header form: "v1,<base64sig> v1,<base64sig> ..." (versioned, space-delimited).
  for (const part of headers.signature.split(" ")) {
    const comma = part.indexOf(",");
    const sig = comma === -1 ? part : part.slice(comma + 1);
    if (sig && timingSafeEqual(sig, expected)) return true;
  }
  return false;
}

// Normalized shape of a Resend email.* webhook event, ready to record.
export interface ResendWebhookEvent {
  eventType: string; // the Resend type minus "email." (delivered, opened, clicked, ...)
  email: string; // recipient address (echoes what we sent)
  occurredAt: string; // event time reported by Resend (ISO 8601)
  campaignId: string | null; // from the send's campaign_id tag, when present
  linkUrl: string | null; // clicked link, email.clicked only
  bounceType: string | null; // email.bounced data.bounce.type ("Permanent" | "Transient" | "Undetermined"); null otherwise
  bounceReason: string | null; // bounce subType[: message] for the audit column; null when absent
}

// Resend `to` can be a string or an array; take the first usable address.
function firstRecipient(to: unknown): string {
  if (typeof to === "string") return to.trim();
  if (Array.isArray(to)) {
    for (const addr of to) if (typeof addr === "string" && addr.trim()) return addr.trim();
  }
  return "";
}

// The campaign_id tag may arrive as Resend's array-of-{name,value} form or as a
// flattened object map; handle both so mapping is robust to either shape.
function campaignTag(tags: unknown): string | null {
  if (Array.isArray(tags)) {
    for (const t of tags) {
      if (t && typeof t === "object" && (t as { name?: unknown }).name === "campaign_id") {
        const value = (t as { value?: unknown }).value;
        if (typeof value === "string" && value) return value;
      }
    }
  } else if (tags && typeof tags === "object") {
    const value = (tags as { campaign_id?: unknown }).campaign_id;
    if (typeof value === "string" && value) return value;
  }
  return null;
}

// Parse a raw Resend webhook body into a normalized event. Returns null for
// anything that is not an `email.*` event with a recipient (e.g. domain.* or
// contact.* events, or malformed bodies), so the handler can 200-and-ignore.
export function parseResendEvent(raw: unknown): ResendWebhookEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const evt = raw as { type?: unknown; created_at?: unknown; data?: unknown };
  if (typeof evt.type !== "string" || !evt.type.startsWith("email.")) return null;

  const data = (evt.data && typeof evt.data === "object" ? evt.data : {}) as Record<string, unknown>;
  const email = firstRecipient(data.to);
  if (!email) return null;

  const eventType = evt.type.slice("email.".length);
  const occurredAt = String(data.created_at ?? evt.created_at ?? "");
  const click = data.click as { link?: unknown } | undefined;
  const linkUrl =
    eventType === "clicked" && click && typeof click.link === "string" ? click.link : null;

  // Resend's email.bounced payload carries data.bounce = { type, subType, message }.
  // type is "Permanent" (hard), "Transient" (soft), or "Undetermined"; only hard
  // bounces suppress (see the handler). bounceReason is subType[: message] for audit.
  const bounce =
    eventType === "bounced" && data.bounce && typeof data.bounce === "object"
      ? (data.bounce as { type?: unknown; subType?: unknown; message?: unknown })
      : undefined;
  const bounceType = bounce && typeof bounce.type === "string" ? bounce.type : null;
  const bounceReason = bounce
    ? [
        typeof bounce.subType === "string" ? bounce.subType : null,
        typeof bounce.message === "string" ? bounce.message : null,
      ]
        .filter(Boolean)
        .join(": ") || null
    : null;

  return {
    eventType,
    email,
    occurredAt,
    campaignId: campaignTag(data.tags),
    linkUrl,
    bounceType,
    bounceReason,
  };
}
