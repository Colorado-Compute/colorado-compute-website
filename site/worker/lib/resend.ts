// Resend transport for the bulk subscriber campaigns. The form-notification
// path stays on Cloudflare Email Sending (lib/email.ts + the JOIN_EMAIL
// binding); only the bulk campaign path sends through Resend, because Cloudflare
// Email Sending is capped at 200/day and is transactional-only, so it is not
// viable for an ~11k opted-in send. Only the transport changes: recipient
// selection, personalization, one-click unsubscribe, the ledger, and
// idempotency all stay in index.ts.
//
// The pure mappers (formatFrom, toResendPayload) unit-test in plain Node;
// sendCampaignEmail makes the one network call and is exercised via MSW in the
// worker tests.

const RESEND_ENDPOINT = "https://api.resend.com/emails";

// Transport-neutral message shape (matches what the handler already built for
// the Cloudflare binding), so the swap is a one-line call change at the seam.
export interface CampaignMessage {
  from: { email: string; name: string };
  to: string;
  replyTo: string;
  subject: string;
  text: string;
  html: string;
  headers?: Record<string, string>;
  // Resend tags echoed back on every webhook event for this send. We set a
  // { name: "campaign_id", value: <id> } tag so the webhook handler can map an
  // event straight to its campaign without guessing from the recipient. Tag
  // names/values are ASCII letters, numbers, underscores, and dashes only;
  // campaign ids (e.g. "launch-2026-06") satisfy this.
  tags?: { name: string; value: string }[];
}

// A send that failed. `retryable` separates transient failures (rate limit, 5xx,
// network) from permanent per-recipient rejections (e.g. 422 invalid address).
// The handler leaves retryable failures eligible (records nothing) so the
// resumable driver loop retries them, and records only permanent failures so
// they are skipped next time. Defaulting unknown failures to retryable means a
// surprise never silently burns a recipient.
export class ResendSendError extends Error {
  readonly retryable: boolean;
  readonly status?: number;
  constructor(message: string, retryable: boolean, status?: number) {
    super(message);
    this.name = "ResendSendError";
    this.retryable = retryable;
    this.status = status;
  }
}

// RFC 5322 From. The display name can contain a comma ("Paul Foley, Colorado
// AI"), which is a header special, so it is always quoted with any embedded
// quote or backslash escaped. Resend takes the From as a single
// "Name <email>" string, unlike the Cloudflare binding's {email,name} object.
export function formatFrom(from: { email: string; name: string }): string {
  const name = from.name.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `"${name}" <${from.email}>`;
}

// Map our message to Resend's POST /emails JSON body. The reply-to field is
// `reply_to` (snake_case) in the REST API; the List-Unsubscribe header pair
// passes through verbatim.
export function toResendPayload(msg: CampaignMessage): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    from: formatFrom(msg.from),
    to: msg.to,
    reply_to: msg.replyTo,
    subject: msg.subject,
    text: msg.text,
    html: msg.html,
  };
  if (msg.headers && Object.keys(msg.headers).length > 0) {
    payload.headers = msg.headers;
  }
  if (msg.tags && msg.tags.length > 0) {
    payload.tags = msg.tags;
  }
  return payload;
}

// Send one campaign email through Resend. Throws ResendSendError on any non-2xx
// or network failure; the caller's per-recipient try/catch decides recording.
export async function sendCampaignEmail(apiKey: string, msg: CampaignMessage): Promise<void> {
  if (!apiKey) {
    // No key configured is an ops fix, not a per-recipient problem: retryable,
    // so the whole batch stays eligible (and the handler's systemic guard
    // records nothing when every send in a batch fails).
    throw new ResendSendError("RESEND_API_KEY is not set", true);
  }

  let res: Response;
  try {
    res = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(toResendPayload(msg)),
    });
  } catch (err) {
    throw new ResendSendError(
      `Resend request failed: ${err instanceof Error ? err.message : String(err)}`,
      true,
    );
  }

  if (res.ok) return;

  // 429 (rate limit) and 5xx are transient; other 4xx (422 invalid recipient,
  // 403, etc.) are permanent for this recipient.
  const retryable = res.status === 429 || res.status >= 500;
  let detail = "";
  try {
    detail = (await res.text()).slice(0, 200);
  } catch {
    // ignore body-read failures; the status code is the signal that matters
  }
  throw new ResendSendError(`Resend ${res.status}: ${detail}`, retryable, res.status);
}
