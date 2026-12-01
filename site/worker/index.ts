// Join-form Worker. With assets.run_worker_first set to ["/api/*"], static
// pages are served directly from assets and this Worker only runs for the
// form endpoint (plus any non-GET request that has no matching asset).
// Env and runtime types come from the generated worker-configuration.d.ts.

import { EmailMessage } from "cloudflare:email";
import { SCORECARD } from "../src/lib/scorecard";
import {
  buildCspDigestEmail,
  type CspDigestRow,
  type CspViolation,
  parseCspReport,
} from "./lib/csp";
import {
  CAMPAIGN_FROM,
  CAMPAIGN_REPLY_TO,
  listUnsubscribeHeaders,
  unsubscribeUrl,
} from "./lib/campaign";
import { DEFAULT_CAMPAIGN_ID, getCampaign, isRetiredCampaign } from "./lib/campaigns";
import { LAUNCH_CAMPAIGN_ID } from "./lib/campaigns/launch";
import { ResendSendError, sendCampaignEmail } from "./lib/resend";
import { parseResendEvent, svixHeaders, verifyWebhookSignature } from "./lib/webhook";
import { verifyAccessJwt } from "./lib/access-jwt";
import { buildEmailRaw } from "./lib/email";
import { SYSTEM_PROMPT } from "./lib/knowledge";
import { lookup as oneTaxLookup, pointLookup as oneTaxPoint, type OneTaxReply } from "./lib/one_tax";
import { applySecurityHeaders } from "./lib/security-headers";
import {
  filterCommitmentIds,
  isPlausibleEmail,
  normalizeLinkedIn,
  singleLine,
} from "./lib/validate";

// Form notifications are sent via Cloudflare Email Sending: from the onboarded
// email.coloradocompute.org subdomain (SENDER) to paul@coloradocompute.org (DESTINATION),
// forwarded via Cloudflare Email Routing and listed as EMAIL_PAUL in src/lib/site.ts.
const DESTINATION = "paul@coloradocompute.org";
// Sender must be on the onboarded Email Sending domain (email.coloradocompute.org) and
// match allowed_sender_addresses for JOIN_EMAIL in wrangler.jsonc.
const SENDER = "forms@email.coloradocompute.org";
const MIN_SUBMIT_MS = 3000;

const FIELD_LIMITS: Record<string, number> = {
  name: 120,
  email: 254,
  organization: 160,
  linkedin: 200,
  note: 2000,
  subject: 160,
  outlet: 160,
  message: 2000,
  feedback: 4000,
};

// Checkbox values are mapped through this allowlist (built from the shared
// scorecard constant), so only these fixed strings can ever reach the email.
const COMMITMENT_LABELS = new Map(
  SCORECARD.flatMap((group) => group.items.map((item) => [item.id, `${item.short} (${group.label})`])),
);
const COMMITMENT_TOTAL = SCORECARD.reduce((n, group) => n + group.items.length, 0);

function redirect(url: URL, path: string, error?: string): Response {
  const target = new URL(path, url.origin);
  if (error) target.searchParams.set("error", error);
  // Build the redirect by hand rather than Response.redirect(): that helper
  // returns an immutable response, so we could not attach the security headers.
  const headers = new Headers({ Location: target.toString() });
  applySecurityHeaders(headers);
  return new Response(null, { status: 303, headers });
}

function methodNotAllowed(allow = "POST"): Response {
  // no-store: a 405 is heuristically cacheable (RFC 9110), and no error should stick.
  const headers = new Headers({ Allow: allow, "Cache-Control": "no-store" });
  applySecurityHeaders(headers);
  return new Response("Method not allowed", { status: 405, headers });
}

// JSON response with the standard security headers (the chat endpoint's reply
// shape; the form endpoints redirect instead). Built by hand for the same reason
// redirect() is: so the security headers attach to a mutable Headers.
function jsonResponse(body: unknown, status = 200): Response {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8" });
  applySecurityHeaders(headers);
  return new Response(JSON.stringify(body), { status, headers });
}

// CSP violation sink. The enforcing policy still POSTs any blocked violation
// here (the report-uri directive fires in enforcing mode too). We log a compact
// summary to observability AND persist a normalized, deduplicated row to D1, so
// the weekly scheduled() digest can surface a new violation type by email
// instead of it sitting unnoticed in the logs.
async function handleCspReport(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return methodNotAllowed();
  try {
    const body = await request.text();
    if (body) {
      console.warn("csp-report:", body.slice(0, 2000));
      // Persist best-effort, and only when not rate-limited: CSP reports are
      // sent automatically by browsers (many per page), we only need signal, so
      // dropping excess from one IP keeps a flood off the D1 write quota. The
      // limiter fails open, so a hiccup never loses a report.
      if (!(await isRateLimited(request, env, "/api/csp-report"))) {
        try {
          const violation = parseCspReport(JSON.parse(body));
          if (violation) await recordCspViolation(env, violation);
        } catch (err) {
          console.error("csp persist failed:", err instanceof Error ? err.message : err);
        }
      }
    }
  } catch {
    // A malformed or empty report is not worth failing over.
  }
  const headers = new Headers();
  applySecurityHeaders(headers);
  return new Response(null, { status: 204, headers });
}

// Upsert a violation by signature: a new type inserts with count 1, a repeat
// bumps the count and last_seen. Parameterized like every other D1 write here,
// so a crafted report URL is stored as inert data.
async function recordCspViolation(env: Env, v: CspViolation): Promise<void> {
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO csp_reports
       (signature, directive, blocked_uri, document_uri, count, first_seen, last_seen)
     VALUES (?, ?, ?, ?, 1, ?, ?)
     ON CONFLICT(signature) DO UPDATE SET count = count + 1, last_seen = excluded.last_seen`,
  )
    .bind(v.signature, v.directive, v.blockedUri, v.documentUri, now, now)
    .run();
}

// Query the CSP table and build the weekly digest, or null when nothing new
// appeared in the window (so the caller stays silent). Exported for tests, which
// drive the window/SQL logic directly against an in-memory D1.
export async function buildCspDigest(
  env: Env,
  sinceIso: string,
): Promise<{ subject: string; body: string } | null> {
  const newRows = await env.DB.prepare(
    `SELECT directive, blocked_uri, document_uri, count, first_seen, last_seen
       FROM csp_reports WHERE first_seen >= ? ORDER BY count DESC, signature ASC LIMIT 50`,
  )
    .bind(sinceIso)
    .all<CspDigestRow>();
  const rows = newRows.results ?? [];
  if (rows.length === 0) return null;
  const totalsRow = await env.DB.prepare(
    "SELECT COUNT(*) AS signatures, COALESCE(SUM(count), 0) AS reports FROM csp_reports",
  ).first<{ signatures: number; reports: number }>();
  return buildCspDigestEmail(rows, {
    signatures: totalsRow?.signatures ?? rows.length,
    reports: totalsRow?.reports ?? 0,
  });
}

async function sendCspDigestEmail(env: Env, subject: string, body: string): Promise<void> {
  const raw = buildEmailRaw({
    senderName: "Colorado Compute website",
    senderAddr: SENDER,
    to: DESTINATION,
    subject,
    replyTo: SENDER,
    bodyText: body,
  });
  await env.JOIN_EMAIL.send(new EmailMessage(SENDER, DESTINATION, raw));
}

// Per-visitor throttle, keyed on the visitor IP and the specific path so each
// endpoint has an independent budget. Returns true when the visitor is over the
// limit. Defaults to the form limiter (10/60s); callers can pass another binding
// (the chat endpoint uses a more generous CHAT_RATE_LIMIT). Fails OPEN: any
// limiter error (or a missing binding) is logged and treated as "allowed",
// because a rate-limiter hiccup must never block a real supporter (Turnstile
// remains the authoritative bot gate). Enforced on Cloudflare's network and the
// local test pool, not in `wrangler dev`.
async function isRateLimited(
  request: Request,
  env: Env,
  path: string,
  limiter?: RateLimit,
): Promise<boolean> {
  const lim = limiter ?? env.FORM_RATE_LIMIT;
  if (!lim) return false;
  try {
    const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
    const { success } = await lim.limit({ key: `${ip}:${path}` });
    return !success;
  } catch (err) {
    console.error("rate-limit check failed (allowing):", err instanceof Error ? err.message : err);
    return false;
  }
}

async function verifyTurnstile(token: string, secret: string, ip: string | null): Promise<boolean> {
  const body = new FormData();
  body.append("secret", secret);
  body.append("response", token);
  if (ip) body.append("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

// Persists the submission to D1 so we keep a queryable record of who joined and
// which commitments resonate. Best-effort: the caller logs and continues on
// failure so a DB hiccup never breaks the email + thank-you flow.
async function recordSubmission(
  env: Env,
  row: {
    name: string;
    email: string;
    organization: string;
    linkedin: string;
    note: string;
    commitmentIds: string[];
  },
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO join_submissions
       (created_at, name, email, organization, linkedin, note, commitments, commitment_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      new Date().toISOString(),
      row.name,
      row.email,
      row.organization || null,
      row.linkedin || null,
      row.note || null,
      JSON.stringify(row.commitmentIds),
      row.commitmentIds.length,
    )
    .run();
}

async function sendJoinEmail(
  env: Env,
  fields: {
    name: string;
    email: string;
    organization: string;
    linkedin: string;
    note: string;
    commitments: string[];
  },
): Promise<void> {
  const raw = buildEmailRaw({
    senderName: "Colorado Compute website",
    senderAddr: SENDER,
    to: DESTINATION,
    subject: `Movement join request: ${fields.name}`,
    replyTo: fields.email,
    bodyText: [
      "New join request from coloradocompute.org.",
      "",
      `Name: ${fields.name}`,
      `Email: ${fields.email}`,
      `Organization: ${fields.organization || "(none given)"}`,
      `LinkedIn: ${fields.linkedin || "(none given)"}`,
      `Commitments of interest (${fields.commitments.length} of ${COMMITMENT_TOTAL}):`,
      ...(fields.commitments.length
        ? fields.commitments.map((label) => `  - ${label}`)
        : ["  (none checked)"]),
      "",
      "Note:",
      fields.note || "(none given)",
    ].join("\n"),
  });
  await env.JOIN_EMAIL.send(new EmailMessage(SENDER, DESTINATION, raw));
}

// Notify on a new contact who shared their email through the assistant. Reuses the
// JOIN_EMAIL routing binding but with a distinct subject and body, so a chat
// contact is easy to triage apart from a join-form submission.
async function sendChatContactEmail(
  env: Env,
  fields: { name: string; email: string; question: string },
): Promise<void> {
  const raw = buildEmailRaw({
    senderName: "Colorado Compute website",
    senderAddr: SENDER,
    to: DESTINATION,
    subject: `Ask Colorado Compute chat, new contact: ${fields.name}`,
    replyTo: fields.email,
    bodyText: [
      "A visitor shared their contact through the Ask Colorado Compute chat assistant on coloradocompute.org.",
      "",
      `Name: ${fields.name}`,
      `Email: ${fields.email}`,
      "",
      "Their latest question:",
      fields.question || "(none)",
    ].join("\n"),
  });
  await env.JOIN_EMAIL.send(new EmailMessage(SENDER, DESTINATION, raw));
}

// return_to is attacker-controllable form input, so it is only ever reflected
// into a redirect after passing this fixed allowlist. Anything else falls back
// to home. These are the only pages that host a join form.
const JOIN_RETURN_TO = new Set(["/", "/framework/", "/join/"]);
function safeReturnTo(value: FormDataEntryValue | null): string {
  const v = typeof value === "string" ? value : "";
  return JOIN_RETURN_TO.has(v) ? v : "/";
}

async function handleJoin(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const form = await request.formData();
  const returnTo = safeReturnTo(form.get("return_to"));

  if (await isRateLimited(request, env, "/api/join")) {
    return redirect(url, returnTo, "ratelimit");
  }

  // Honeypot: bots that fill the hidden field get a quiet success.
  const honeypot = String(form.get("website") ?? "");
  if (honeypot.length > 0) {
    return redirect(url, "/join/thanks/");
  }

  // Submit-speed check: the page stamps ts on load; instant posts are bots.
  const ts = Number(form.get("ts") ?? 0);
  if (ts > 0 && Date.now() - ts < MIN_SUBMIT_MS) {
    return redirect(url, returnTo, "verification");
  }

  const name = singleLine(String(form.get("name") ?? "")).slice(0, FIELD_LIMITS.name);
  const email = singleLine(String(form.get("email") ?? "")).slice(0, FIELD_LIMITS.email);
  const organization = singleLine(String(form.get("organization") ?? "")).slice(
    0,
    FIELD_LIMITS.organization,
  );
  const linkedinRaw = singleLine(String(form.get("linkedin") ?? "")).slice(
    0,
    FIELD_LIMITS.linkedin,
  );
  const note = String(form.get("note") ?? "")
    .trim()
    .slice(0, FIELD_LIMITS.note);
  // Keep the validated ids (for the D1 row) and their labels (for the email).
  const commitmentIds = filterCommitmentIds(
    form.getAll("commitments").map(String),
    COMMITMENT_LABELS,
  );
  const commitmentLabels = commitmentIds.map((id) => COMMITMENT_LABELS.get(id) as string);

  if (name.length === 0 || !isPlausibleEmail(email)) {
    return redirect(url, returnTo, "invalid");
  }

  // LinkedIn is optional; when present it must be a linkedin.com profile URL.
  const linkedin = normalizeLinkedIn(linkedinRaw);
  if (linkedin === null) {
    return redirect(url, returnTo, "linkedin");
  }

  const token = String(form.get("cf-turnstile-response") ?? "");
  const ip = request.headers.get("CF-Connecting-IP");
  if (token.length === 0 || !(await verifyTurnstile(token, env.TURNSTILE_SECRET_KEY, ip))) {
    return redirect(url, returnTo, "verification");
  }

  // Record to D1 first (best-effort) so an email hiccup never loses the row.
  try {
    await recordSubmission(env, { name, email, organization, linkedin, note, commitmentIds });
  } catch (err) {
    console.error("D1 insert failed:", err instanceof Error ? err.message : err);
  }

  try {
    await sendJoinEmail(env, {
      name,
      email,
      organization,
      linkedin,
      note,
      commitments: commitmentLabels,
    });
  } catch (err) {
    console.error("send_email failed:", err instanceof Error ? err.message : err);
    return redirect(url, returnTo, "delivery");
  }

  return redirect(url, "/join/thanks/");
}

async function sendContactEmail(
  env: Env,
  fields: { name: string; email: string; subject: string; message: string },
): Promise<void> {
  // Reuses the JOIN_EMAIL binding: despite the name, it is a generic Email
  // Routing send to DESTINATION, shared by the join and contact forms.
  const raw = buildEmailRaw({
    senderName: "Colorado Compute website",
    senderAddr: SENDER,
    to: DESTINATION,
    subject: `Website contact: ${fields.subject}`,
    replyTo: fields.email,
    bodyText: [
      "New contact message from coloradocompute.org.",
      "",
      `Name: ${fields.name}`,
      `Email: ${fields.email}`,
      `Subject: ${fields.subject}`,
      "",
      "Message:",
      fields.message,
    ].join("\n"),
  });
  await env.JOIN_EMAIL.send(new EmailMessage(SENDER, DESTINATION, raw));
}

async function handleContact(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (await isRateLimited(request, env, "/api/contact")) {
    return redirect(url, "/contact/", "ratelimit");
  }
  const form = await request.formData();

  // Honeypot: bots that fill the hidden field get a quiet success.
  const honeypot = String(form.get("website") ?? "");
  if (honeypot.length > 0) {
    return redirect(url, "/contact/thanks/");
  }

  // Submit-speed check: the page stamps ts on load; instant posts are bots.
  const ts = Number(form.get("ts") ?? 0);
  if (ts > 0 && Date.now() - ts < MIN_SUBMIT_MS) {
    return redirect(url, "/contact/", "verification");
  }

  const name = singleLine(String(form.get("name") ?? "")).slice(0, FIELD_LIMITS.name);
  const email = singleLine(String(form.get("email") ?? "")).slice(0, FIELD_LIMITS.email);
  const subject = singleLine(String(form.get("subject") ?? "")).slice(0, FIELD_LIMITS.subject);
  const message = String(form.get("message") ?? "")
    .trim()
    .slice(0, FIELD_LIMITS.message);

  if (name.length === 0 || subject.length === 0 || message.length === 0 || !isPlausibleEmail(email)) {
    return redirect(url, "/contact/", "invalid");
  }

  const token = String(form.get("cf-turnstile-response") ?? "");
  const ip = request.headers.get("CF-Connecting-IP");
  if (token.length === 0 || !(await verifyTurnstile(token, env.TURNSTILE_SECRET_KEY, ip))) {
    return redirect(url, "/contact/", "verification");
  }

  try {
    await sendContactEmail(env, { name, email, subject, message });
  } catch (err) {
    console.error("send_email failed:", err instanceof Error ? err.message : err);
    return redirect(url, "/contact/", "delivery");
  }

  return redirect(url, "/contact/thanks/");
}

async function sendPressEmail(
  env: Env,
  fields: { name: string; email: string; outlet: string; message: string },
): Promise<void> {
  // Reuses the JOIN_EMAIL binding: despite the name, it is a generic Email
  // Routing send to DESTINATION, shared by the join, contact, and press forms.
  const raw = buildEmailRaw({
    senderName: "Colorado Compute website",
    senderAddr: SENDER,
    to: DESTINATION,
    subject: `Press inquiry: ${fields.name}`,
    replyTo: fields.email,
    bodyText: [
      "New press inquiry from coloradocompute.org.",
      "",
      `Name: ${fields.name}`,
      `Email: ${fields.email}`,
      `Outlet: ${fields.outlet || "(none given)"}`,
      "",
      "Message:",
      fields.message,
    ].join("\n"),
  });
  await env.JOIN_EMAIL.send(new EmailMessage(SENDER, DESTINATION, raw));
}

async function handlePress(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (await isRateLimited(request, env, "/api/press")) {
    return redirect(url, "/press/", "ratelimit");
  }
  const form = await request.formData();

  // Honeypot: bots that fill the hidden field get a quiet success.
  const honeypot = String(form.get("website") ?? "");
  if (honeypot.length > 0) {
    return redirect(url, "/press/thanks/");
  }

  // Submit-speed check: the page stamps ts on load; instant posts are bots.
  const ts = Number(form.get("ts") ?? 0);
  if (ts > 0 && Date.now() - ts < MIN_SUBMIT_MS) {
    return redirect(url, "/press/", "verification");
  }

  const name = singleLine(String(form.get("name") ?? "")).slice(0, FIELD_LIMITS.name);
  const email = singleLine(String(form.get("email") ?? "")).slice(0, FIELD_LIMITS.email);
  const outlet = singleLine(String(form.get("outlet") ?? "")).slice(0, FIELD_LIMITS.outlet);
  const message = String(form.get("message") ?? "")
    .trim()
    .slice(0, FIELD_LIMITS.message);

  if (name.length === 0 || !isPlausibleEmail(email) || message.length === 0) {
    return redirect(url, "/press/", "invalid");
  }

  const token = String(form.get("cf-turnstile-response") ?? "");
  const ip = request.headers.get("CF-Connecting-IP");
  if (token.length === 0 || !(await verifyTurnstile(token, env.TURNSTILE_SECRET_KEY, ip))) {
    return redirect(url, "/press/", "verification");
  }

  try {
    await sendPressEmail(env, { name, email, outlet, message });
  } catch (err) {
    console.error("send_email failed:", err instanceof Error ? err.message : err);
    return redirect(url, "/press/", "delivery");
  }

  return redirect(url, "/press/thanks/");
}

async function sendFeedbackEmail(
  env: Env,
  fields: { name: string; email: string; feedback: string },
): Promise<void> {
  // Reuses the JOIN_EMAIL binding: despite the name, it is a generic Email
  // Routing send to DESTINATION, shared by the join, contact, press, and
  // feedback forms.
  const raw = buildEmailRaw({
    senderName: "Colorado Compute website",
    senderAddr: SENDER,
    to: DESTINATION,
    subject: `Movement feedback from ${fields.name}`,
    replyTo: fields.email,
    bodyText: [
      "New feedback from coloradocompute.org.",
      "",
      `Name: ${fields.name}`,
      `Email: ${fields.email}`,
      "",
      "Feedback:",
      fields.feedback,
    ].join("\n"),
  });
  await env.JOIN_EMAIL.send(new EmailMessage(SENDER, DESTINATION, raw));
}

async function handleFeedback(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (await isRateLimited(request, env, "/api/feedback")) {
    return redirect(url, "/feedback/", "ratelimit");
  }
  const form = await request.formData();

  // Honeypot: bots that fill the hidden field get a quiet success.
  const honeypot = String(form.get("website") ?? "");
  if (honeypot.length > 0) {
    return redirect(url, "/feedback/thanks/");
  }

  // Submit-speed check: the page stamps ts on load; instant posts are bots.
  const ts = Number(form.get("ts") ?? 0);
  if (ts > 0 && Date.now() - ts < MIN_SUBMIT_MS) {
    return redirect(url, "/feedback/", "verification");
  }

  const name = singleLine(String(form.get("name") ?? "")).slice(0, FIELD_LIMITS.name);
  const email = singleLine(String(form.get("email") ?? "")).slice(0, FIELD_LIMITS.email);
  const feedback = String(form.get("feedback") ?? "")
    .trim()
    .slice(0, FIELD_LIMITS.feedback);

  if (name.length === 0 || feedback.length === 0 || !isPlausibleEmail(email)) {
    return redirect(url, "/feedback/", "invalid");
  }

  const token = String(form.get("cf-turnstile-response") ?? "");
  const ip = request.headers.get("CF-Connecting-IP");
  if (token.length === 0 || !(await verifyTurnstile(token, env.TURNSTILE_SECRET_KEY, ip))) {
    return redirect(url, "/feedback/", "verification");
  }

  try {
    await sendFeedbackEmail(env, { name, email, feedback });
  } catch (err) {
    console.error("send_email failed:", err instanceof Error ? err.message : err);
    return redirect(url, "/feedback/", "delivery");
  }

  return redirect(url, "/feedback/thanks/");
}

// ---- Email campaigns: bulk subscriber sends + one-click unsubscribe --------

// Hard ceiling on emails sent per /api/campaign/send call, independent of the
// requested limit, so one Worker invocation stays well inside the subrequest and
// CPU budget. The driver loops, calling the endpoint repeatedly, to send more.
const CAMPAIGN_MAX_BATCH = 200;

// Record (or update) one recipient's send result. The composite PK
// (campaign_id, email) makes this idempotent: a recipient already recorded for a
// campaign is never reselected, so batches are resumable and a double-send is
// impossible.
async function recordCampaignSend(
  env: Env,
  campaign: string,
  email: string,
  status: "sent" | "failed",
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO campaign_sends (campaign_id, email, status, sent_at)
       VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(campaign_id, email) DO UPDATE SET status = excluded.status, sent_at = excluded.sent_at`,
  )
    .bind(campaign, email, status)
    .run();
}

// Most recent campaign a recipient was sent, used to attribute a Resend webhook
// event that carries no campaign_id tag (e.g. the launch, whose sends predate
// tagging). An address is in at most a handful of campaigns and the latest send
// is the right attribution.
async function campaignForEmail(env: Env, email: string): Promise<string | null> {
  const row = await env.DB.prepare(
    `SELECT campaign_id FROM campaign_sends WHERE email = ? ORDER BY sent_at DESC LIMIT 1`,
  )
    .bind(email)
    .first<{ campaign_id: string }>();
  return row?.campaign_id ?? null;
}

// Record one Resend webhook event. Idempotent on event_id (the Svix message id),
// so webhook retries collapse to a single row. bounce_type is stored for bounced
// events (so soft bounces can be counted toward the suppression threshold), NULL
// otherwise.
async function recordCampaignEvent(
  env: Env,
  e: {
    eventId: string;
    campaignId: string;
    email: string;
    eventType: string;
    occurredAt: string;
    linkUrl: string | null;
    bounceType: string | null;
  },
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO campaign_events (event_id, campaign_id, email, event_type, occurred_at, link_url, bounce_type)
       VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(event_id) DO NOTHING`,
  )
    .bind(e.eventId, e.campaignId, e.email, e.eventType, e.occurredAt, e.linkUrl, e.bounceType)
    .run();
}

// Suppress a subscriber after the address proves undeliverable: flip them out of
// 'subscribed' so the send selection (status='subscribed' only) can never re-mail
// them in any future campaign. This is the enforcement the launch send lacked, the
// missing brake that let the bounce rate run away. Scoped to currently-subscribed
// rows, so it never overrides an 'unsubscribed' choice, and a no-op (zero rows)
// when the address is not on the list.
async function suppressSubscriber(
  env: Env,
  email: string,
  status: "bounced" | "complained",
  reason: string | null,
): Promise<void> {
  await env.DB.prepare(
    `UPDATE subscribers SET status = ?, suppressed_at = datetime('now'), bounce_reason = ?
       WHERE email = ? AND status = 'subscribed'`,
  )
    .bind(status, reason, email)
    .run();
}

// A subscriber is suppressed after this many DISTINCT soft (Transient) bounces. A
// hard bounce or complaint suppresses on the first event; soft bounces are often
// transient (full mailbox, greylisting), so they get a few chances before removal.
const SOFT_BOUNCE_THRESHOLD = 3;

// Count an address's soft-bounce events across all campaigns. Reads the event log
// (deduped by event_id), so the count is idempotent under webhook retries: a retried
// soft-bounce event is the same row and never advances the threshold twice.
async function countSoftBounces(env: Env, email: string): Promise<number> {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM campaign_events
      WHERE email = ? AND event_type = 'bounced' AND bounce_type = 'Transient'`,
  )
    .bind(email)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

// POST /api/resend-webhook. PUBLIC (Resend posts here), gated by the Svix
// signature rather than the admin token: the raw body is verified against
// RESEND_WEBHOOK_SECRET before anything is trusted, and the handler fails closed
// when that secret is unset. Records delivered/bounced/complained/opened/clicked
// events into campaign_events for the analytics dashboard. Unknown event types
// and unmappable recipients are acknowledged with 200 so Resend does not retry
// them; a transient D1 error returns 500 so Resend does.
async function handleResendWebhook(request: Request, env: Env): Promise<Response> {
  const headers = svixHeaders(request);
  const body = await request.text();
  const verified = await verifyWebhookSignature(
    env.RESEND_WEBHOOK_SECRET ?? "",
    headers,
    body,
    Math.floor(Date.now() / 1000),
  );
  if (!verified) return jsonResponse({ error: "invalid signature" }, 401);

  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return jsonResponse({ error: "invalid JSON body" }, 400);
  }

  const event = parseResendEvent(payload);
  if (!event) return jsonResponse({ ok: true, ignored: true });

  const campaignId = event.campaignId ?? (await campaignForEmail(env, event.email));
  if (!campaignId) return jsonResponse({ ok: true, unmapped: true });

  try {
    await recordCampaignEvent(env, {
      eventId: headers.id,
      campaignId,
      email: event.email,
      eventType: event.eventType,
      occurredAt: event.occurredAt,
      linkUrl: event.linkUrl,
      bounceType: event.bounceType,
    });
    // Enforcement, not just logging: a known-bad address is suppressed so no future
    // campaign re-sends to it. A hard (Permanent) bounce or spam complaint suppresses
    // on the first event; a soft (Transient) bounce suppresses only after
    // SOFT_BOUNCE_THRESHOLD distinct soft bounces (counted from the deduped event log,
    // recorded just above, so the current one is included). Kept in this try so a D1
    // failure returns 500 and Resend retries; the insert is ON CONFLICT DO NOTHING and
    // every UPDATE here is idempotent, so a retry is safe.
    if (event.eventType === "complained") {
      await suppressSubscriber(env, event.email, "complained", "spam complaint");
    } else if (event.eventType === "bounced" && event.bounceType === "Permanent") {
      await suppressSubscriber(env, event.email, "bounced", event.bounceReason);
    } else if (event.eventType === "bounced" && event.bounceType === "Transient") {
      const softCount = await countSoftBounces(env, event.email);
      if (softCount >= SOFT_BOUNCE_THRESHOLD) {
        await suppressSubscriber(env, event.email, "bounced", `soft bounce x${softCount}`);
      }
    }
  } catch (err) {
    console.error("campaign event record failed:", err instanceof Error ? err.message : err);
    return jsonResponse({ error: "record failed" }, 500);
  }
  return jsonResponse({ ok: true });
}

// Flip a subscriber to unsubscribed by their one-click token. A no-op when the
// token is unknown or already unsubscribed (the end state is identical), so the
// caller can always report success without leaking whether a token was valid.
async function unsubscribeByToken(env: Env, token: string): Promise<void> {
  await env.DB.prepare(
    `UPDATE subscribers SET status = 'unsubscribed', unsubscribed_at = datetime('now')
       WHERE unsub_token = ? AND status != 'unsubscribed'`,
  )
    .bind(token)
    .run();
}

// Self-contained confirmation page. Inline styles only (the site CSP allows
// 'unsafe-inline' for styles but blocks scripts, and font-src is 'self'), so this
// ships no script and no external asset and uses system fonts.
function unsubscribePage(heading: string, body: string): Response {
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${heading}</title></head>
<body style="margin:0;background:#F7F3EB;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#15191F;">
<div style="max-width:520px;margin:64px auto;padding:32px;background:#FFFFFF;border-radius:10px;">
<div style="color:#20543C;font-weight:700;font-size:14px;letter-spacing:0.4px;">COLORADO COMPUTE</div>
<h1 style="font-size:22px;margin:12px 0 10px 0;">${heading}</h1>
<p style="font-size:16px;line-height:1.6;color:#5A6068;margin:0 0 18px 0;">${body}</p>
<p style="font-size:14px;margin:0;"><a href="https://coloradocompute.org/" style="color:#0F5E55;font-weight:600;">Return to coloradocompute.org</a></p>
</div></body></html>`;
  const headers = new Headers({ "Content-Type": "text/html; charset=utf-8" });
  applySecurityHeaders(headers);
  return new Response(html, { status: 200, headers });
}

// Unsubscribe endpoint. POST is the RFC 8058 one-click path (mail clients POST
// List-Unsubscribe=One-Click to the List-Unsubscribe URL); GET is a human
// clicking the visible link. Both flip the subscriber by token and must always
// succeed for compliance, so there is no Turnstile and no blocking rate limit
// here. POST returns an empty 200; GET renders the confirmation page.
async function handleUnsubscribe(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const token = singleLine(url.searchParams.get("token") ?? "").slice(0, 100);
  if (token) {
    try {
      await unsubscribeByToken(env, token);
    } catch (err) {
      console.error("unsubscribe failed:", err instanceof Error ? err.message : err);
    }
  }
  if (request.method === "POST") {
    const headers = new Headers();
    applySecurityHeaders(headers);
    return new Response(null, { status: 200, headers });
  }
  if (!token) {
    return unsubscribePage(
      "Unsubscribe link incomplete",
      `This link is missing its code. Email ${CAMPAIGN_REPLY_TO} and we will remove you right away.`,
    );
  }
  return unsubscribePage(
    "You have been unsubscribed",
    "You will not receive any more campaign emails from Colorado Compute. We are sorry to see you go.",
  );
}

function bearerToken(request: Request): string {
  const header = request.headers.get("Authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

interface CampaignSendBody {
  campaign?: unknown;
  limit?: unknown;
  dryRun?: unknown;
}

// Subscribed recipients not yet recorded for this campaign. Shared by the dryRun
// count, the send selection, and the cron remaining-guard.
const SELECT_REMAINING = `SELECT COUNT(*) AS n FROM subscribers s
     LEFT JOIN campaign_sends cs ON cs.campaign_id = ? AND cs.email = s.email
    WHERE s.status = 'subscribed' AND cs.email IS NULL`;

// How many recipients are still eligible for a campaign (dryRun + cron guards).
async function remainingFor(env: Env, campaign: string): Promise<number> {
  const row = await env.DB.prepare(SELECT_REMAINING).bind(campaign).first<{ n: number }>();
  return row?.n ?? 0;
}

// How many were already sent (status='sent') for a campaign. Used by the launch
// cron's warm-up cap to bound the first wave by ledger count, not by counting
// fires (self-correcting if a fire is missed or a Resend 429 slips).
async function countSentForCampaign(env: Env, campaign: string): Promise<number> {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM campaign_sends WHERE campaign_id = ? AND status = 'sent'`,
  )
    .bind(campaign)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

interface CampaignBatchResult {
  campaign: string;
  sent: number;
  failed: number;
  systemic: boolean;
  remaining: number;
}

// Send one bounded batch of a campaign. Selects subscribed recipients not yet
// recorded for this campaign, looks up the campaign's content by id, and sends
// each through Resend (lib/resend.ts) with personalized one-click-unsubscribe
// headers, recording successes. Idempotent and resumable: re-calling continues
// where it left off, returning { sent, failed, remaining } so a driver (the HTTP
// handler or the scheduled() cron) can loop until remaining is 0. Returns null
// for an unknown campaign id. A fully-failing batch (sent 0) is treated as
// systemic (bad key, rate-limited from the first call, outage): nothing is
// recorded, so the batch stays eligible. On a partial batch, only permanent
// failures are recorded; retryable failures (429, 5xx) are left eligible.
async function sendCampaignBatch(
  env: Env,
  campaign: string,
  limit: number,
): Promise<CampaignBatchResult | null> {
  const content = getCampaign(campaign);
  if (!content) return null;

  const rows = await env.DB.prepare(
    `SELECT s.email AS email, s.first_name AS first_name, s.unsub_token AS unsub_token
       FROM subscribers s
       LEFT JOIN campaign_sends cs ON cs.campaign_id = ? AND cs.email = s.email
      WHERE s.status = 'subscribed' AND cs.email IS NULL
      ORDER BY s.email
      LIMIT ?`,
  )
    .bind(campaign, limit)
    .all<{ email: string; first_name: string; unsub_token: string }>();
  const recipients = rows.results ?? [];

  let sent = 0;
  const permanentFailures: string[] = [];
  const retryableFailures: string[] = [];
  for (const r of recipients) {
    const unsubUrl = unsubscribeUrl(r.unsub_token);
    const ctx = { firstName: r.first_name ?? "", unsubUrl };
    try {
      await sendCampaignEmail(env.RESEND_API_KEY, {
        from: CAMPAIGN_FROM,
        to: r.email,
        replyTo: CAMPAIGN_REPLY_TO,
        subject: content.subject,
        text: content.buildText(ctx),
        html: content.buildHtml(ctx),
        headers: listUnsubscribeHeaders(unsubUrl),
        tags: [{ name: "campaign_id", value: campaign }],
      });
      await recordCampaignSend(env, campaign, r.email, "sent");
      sent++;
    } catch (err) {
      console.error("campaign send failed:", r.email, err instanceof Error ? err.message : err);
      // Unknown errors default to retryable so a surprise never burns a recipient.
      const retryable = err instanceof ResendSendError ? err.retryable : true;
      (retryable ? retryableFailures : permanentFailures).push(r.email);
    }
  }

  const failedCount = permanentFailures.length + retryableFailures.length;
  // A batch where nothing sent is treated as systemic (bad key, rate-limited from
  // the first call, outage): record nothing, so the whole batch stays eligible.
  // Otherwise record only PERMANENT per-recipient failures (e.g. an invalid
  // address) so they are skipped next time; retryable failures (429, 5xx) are
  // left unrecorded so the resumable driver loop picks them up again.
  const systemic = sent === 0 && failedCount > 0;
  if (!systemic) {
    for (const email of permanentFailures) {
      await recordCampaignSend(env, campaign, email, "failed");
    }
  }

  return {
    campaign,
    sent,
    failed: failedCount,
    systemic,
    remaining: await remainingFor(env, campaign),
  };
}

// POST /api/campaign/send. Bearer-auth via CAMPAIGN_ADMIN_TOKEN. Parses the body,
// supports a dryRun count, and otherwise sends one bounded batch via
// sendCampaignBatch, rejecting an unknown campaign id rather than sending the
// default letter under the wrong ledger key, and refusing a retired pre-rename
// campaign with 410.
async function handleCampaignSend(request: Request, env: Env): Promise<Response> {
  const expected = env.CAMPAIGN_ADMIN_TOKEN;
  const provided = bearerToken(request);
  if (!expected || provided.length === 0 || provided !== expected) {
    return jsonResponse({ error: "unauthorized" }, 401);
  }

  let body: CampaignSendBody = {};
  try {
    body = (await request.json()) as CampaignSendBody;
  } catch {
    return jsonResponse({ error: "invalid JSON body" }, 400);
  }

  const campaign =
    singleLine(typeof body.campaign === "string" ? body.campaign : "").slice(0, 80) ||
    DEFAULT_CAMPAIGN_ID;
  const requested =
    typeof body.limit === "number" && Number.isFinite(body.limit)
      ? Math.floor(body.limit)
      : CAMPAIGN_MAX_BATCH;
  const limit = Math.max(0, Math.min(requested, CAMPAIGN_MAX_BATCH));
  const dryRun = body.dryRun === true;

  // The pre-rename letters are history, not sendable content (campaigns/index.ts).
  if (isRetiredCampaign(campaign)) {
    return jsonResponse({ error: "retired pre-rename campaign", campaign }, 410);
  }

  if (dryRun || limit === 0) {
    return jsonResponse({ campaign, dryRun: true, remaining: await remainingFor(env, campaign), limit });
  }

  const result = await sendCampaignBatch(env, campaign, limit);
  if (!result) {
    return jsonResponse({ error: "unknown campaign", campaign }, 400);
  }
  return jsonResponse(result);
}

// ---- Ask Colorado Compute: the front-page assistant (/api/chat) -----------

// The model is a single swappable constant. Default is OpenAI gpt-oss-20b
// (US-origin, free tier), chosen 2026-06-21 for instruction-following and
// US-origin optics. Levers: "@cf/meta/llama-3.1-8b-instruct" for more free-tier
// headroom, "@cf/meta/llama-3.3-70b-instruct-fp8-fast" for tighter guardrails.
const CHAT_MODEL = "@cf/openai/gpt-oss-20b";
const CHAT_MAX_TURNS = 10; // most recent client turns kept as context
const CHAT_MAX_CHARS = 1500; // per-message ceiling, blocks prompt-stuffing
const CHAT_MAX_OUTPUT_TOKENS = 512; // cap on the answer length (Neuron budget)

// The one contact-fallback reply. Used whenever the assistant cannot answer
// (binding missing, inference error, empty output), so it never invents one.
const CHAT_FALLBACK =
  "The assistant is unavailable right now. Please reach us through the contact page at /contact/, and we will help.";

// gpt-oss-20b is a reasoning model on Cloudflare's Responses-API shape: the
// binding takes `instructions` + `input` and returns `output_text` (a
// convenience field) plus an `output[]` array (a reasoning item, then a message
// item). We read defensively, and also accept the legacy `response` field that
// the dynamic-run path returns, so a model swap needs no parser change.
interface AiResult {
  output_text?: string;
  output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
  response?: string;
}
interface AiBinding {
  run(model: string, input: Record<string, unknown>): Promise<AiResult>;
}

function extractReply(result: AiResult): string {
  if (typeof result.output_text === "string" && result.output_text.trim()) {
    return result.output_text.trim();
  }
  if (Array.isArray(result.output)) {
    for (const item of result.output) {
      if (item && item.type === "message" && Array.isArray(item.content)) {
        const text = item.content
          .filter((c) => c && c.type === "output_text" && typeof c.text === "string")
          .map((c) => c.text as string)
          .join("")
          .trim();
        if (text) return text;
      }
    }
  }
  if (typeof result.response === "string") return result.response.trim();
  return "";
}

// Clean the model reply for the plain-text bubble. Two jobs: (1) hard-enforce
// the one voice non-negotiable, no em dashes ever (the system prompt asks for
// it, but an LLM still slips, so we guarantee it server-side, which also
// survives a CHAT_MODEL swap); (2) strip markdown the model sometimes emits, so
// the visitor never sees literal **, #, or "- " in a reply rendered with
// textContent. The widget keeps newlines (white-space: pre-wrap), so stripped
// bullets stay on their own lines.
function enforceVoice(text: string): string {
  return text
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, "") // markdown headings
    .replace(/^[ \t]*[-*+][ \t]+/gm, "") // bullet-list markers at line start
    .replace(/\*\*/g, "") // bold **
    .replace(/__/g, "") // bold __
    .replace(/\*/g, "") // any remaining emphasis asterisk
    .replace(/`+/g, "") // inline-code / code-fence backticks
    .replace(/[\u202f\u00a0]/g, " ") // narrow / non-breaking space -> space
    .replace(/\u2011/g, "-") // non-breaking hyphen -> hyphen
    .replace(/\s*[\u2014\u2013]\s*/g, ", ") // em / en dash -> comma
    .replace(/ +,/g, ",") // stray space before a comma
    .replace(/,(?:\s*,)+/g, ",") // collapse repeated commas
    .replace(/,\s*\./g, ".") // ", ." -> "."
    .replace(/[ \t]{2,}/g, " ") // collapse runs of spaces
    .replace(/\n{3,}/g, "\n\n") // cap blank-line runs
    .trim();
}

// One chat turn (a question and its reply) per row, grouped by a client session
// id. mode is 'share' or 'anonymous'; name/email are null unless the visitor
// shared them in share mode. No IP is stored. Best-effort, like recordSubmission.
async function recordChatLog(
  env: Env,
  row: {
    sessionId: string;
    mode: string;
    name: string | null;
    email: string | null;
    question: string;
    reply: string;
  },
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO chat_logs (created_at, session_id, mode, name, email, question, reply)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      new Date().toISOString(),
      row.sessionId,
      row.mode,
      row.name,
      row.email,
      row.question,
      row.reply,
    )
    .run();
}

// True if an email is already on the movement list, so a shared chat contact is
// added (and pinged) at most once.
async function emailAlreadyJoined(env: Env, email: string): Promise<boolean> {
  const row = await env.DB.prepare("SELECT 1 AS hit FROM join_submissions WHERE email = ? LIMIT 1")
    .bind(email)
    .first<{ hit: number }>();
  return row !== null;
}

// True if this conversation already has a row carrying a name or email, so we
// store the identity once per conversation (PII minimization): later turns keep
// only the session_id. Deletion by email still removes every row for a person.
async function sessionHasIdentity(env: Env, sessionId: string): Promise<boolean> {
  const row = await env.DB.prepare(
    "SELECT 1 AS hit FROM chat_logs WHERE session_id = ? AND (email IS NOT NULL OR name IS NOT NULL) LIMIT 1",
  )
    .bind(sessionId)
    .first<{ hit: number }>();
  return row !== null;
}

async function handleChat(request: Request, env: Env): Promise<Response> {
  const chatLimiter =
    (env as unknown as { CHAT_RATE_LIMIT?: RateLimit }).CHAT_RATE_LIMIT ?? env.FORM_RATE_LIMIT;
  if (await isRateLimited(request, env, "/api/chat", chatLimiter)) {
    return jsonResponse(
      {
        fallback: true,
        reply:
          "You are sending messages quickly. Please pause a moment, or reach us through the contact page at /contact/.",
      },
      429,
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse(
      { fallback: true, reply: "Sorry, I could not read that. Please try again." },
      400,
    );
  }
  const body =
    payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};

  // Keep only well-formed user/assistant turns (a client system role is ignored,
  // so a visitor cannot overwrite the guardrails), cap each one, and keep the
  // most recent few. The last turn must be a user message.
  const history: { role: string; content: string }[] = [];
  if (Array.isArray(body.messages)) {
    for (const m of body.messages) {
      if (!m || typeof m !== "object") continue;
      const role = (m as Record<string, unknown>).role;
      const content = (m as Record<string, unknown>).content;
      if ((role === "user" || role === "assistant") && typeof content === "string") {
        const trimmed = content.slice(0, CHAT_MAX_CHARS);
        if (trimmed.trim().length > 0) history.push({ role, content: trimmed });
      }
    }
  }
  const recent = history.slice(-CHAT_MAX_TURNS);
  if (recent.length === 0 || recent[recent.length - 1].role !== "user") {
    return jsonResponse(
      { fallback: true, reply: "Please type a question to get started." },
      400,
    );
  }
  const question = recent[recent.length - 1].content;

  // Logging identity. Default is share (the widget's default); anonymous must be
  // explicit, and forces identity off regardless of what the client sent.
  const mode = body.mode === "anonymous" ? "anonymous" : "share";
  const sessionId =
    singleLine(typeof body.sessionId === "string" ? body.sessionId : "").slice(0, 100) ||
    "unknown";
  let name: string | null = null;
  let email: string | null = null;
  if (mode === "share") {
    const nameRaw = singleLine(typeof body.name === "string" ? body.name : "").slice(
      0,
      FIELD_LIMITS.name,
    );
    const emailRaw = singleLine(typeof body.email === "string" ? body.email : "").slice(
      0,
      FIELD_LIMITS.email,
    );
    if (nameRaw.length > 0) name = nameRaw;
    if (isPlausibleEmail(emailRaw)) email = emailRaw;
  }

  // Generate the reply, or degrade to the contact fallback. Never invent one.
  const AI = (env as unknown as { AI?: AiBinding }).AI;
  let reply = "";
  let answered = false;
  if (AI) {
    try {
      const result = await AI.run(CHAT_MODEL, {
        instructions: SYSTEM_PROMPT, // server-owned; client never sets the system prompt
        input: recent,
        reasoning: { effort: "low" }, // low effort for speed
        max_output_tokens: CHAT_MAX_OUTPUT_TOKENS,
      });
      reply = enforceVoice(extractReply(result));
      answered = reply.length > 0;
    } catch (err) {
      console.error("chat inference failed:", err instanceof Error ? err.message : err);
    }
  } else {
    console.error("chat: AI binding missing; serving fallback");
  }
  if (!answered) reply = CHAT_FALLBACK;

  // Log the turn (best-effort: a DB hiccup must never break the reply). Store the
  // name/email once per conversation: if this session already captured an
  // identity, this turn's row keeps only the session_id.
  try {
    let rowName = name;
    let rowEmail = email;
    if ((rowName || rowEmail) && (await sessionHasIdentity(env, sessionId))) {
      rowName = null;
      rowEmail = null;
    }
    await recordChatLog(env, { sessionId, mode, name: rowName, email: rowEmail, question, reply });
  } catch (err) {
    console.error("chat log insert failed:", err instanceof Error ? err.message : err);
  }

  // Share mode with a new email adds the contact to the movement list once, and
  // sends the one join-notification email. Already-listed emails are skipped, so
  // a repeat chatter is neither re-added nor re-pinged.
  if (mode === "share" && email) {
    try {
      if (!(await emailAlreadyJoined(env, email))) {
        const contactName = name || "(from Ask Colorado Compute chat)";
        await recordSubmission(env, {
          name: contactName,
          email,
          organization: "",
          linkedin: "",
          note: "(joined via Ask Colorado Compute chat)",
          commitmentIds: [],
        });
        try {
          await sendChatContactEmail(env, { name: contactName, email, question });
        } catch (err) {
          console.error("chat join email failed:", err instanceof Error ? err.message : err);
        }
      }
    } catch (err) {
      console.error("chat join add failed:", err instanceof Error ? err.message : err);
    }
  }

  return answered ? jsonResponse({ reply }) : jsonResponse({ fallback: true, reply }, 503);
}

// ---- Campaign analytics (Access-gated dashboard) ---------------------------

interface CampaignStats {
  totals: {
    subscribed: number;
    sent: number;
    failed: number;
    remaining: number;
    delivered: number;
    bounced: number;
    complained: number;
    uniqueOpens: number;
    totalOpens: number;
    uniqueClicks: number;
    totalClicks: number;
    unsubscribed: number;
  };
  rates: {
    deliveryRate: number;
    openRate: number;
    clickRate: number;
    bounceRate: number;
    complaintRate: number;
    unsubRate: number;
  };
  flags: { bounceHigh: boolean; complaintHigh: boolean };
  topLinks: { url: string; clicks: number }[];
  sendsByHour: { hour: string; sent: number }[];
  recipients?: { opened: string[]; clicked: string[]; bounced: string[]; unsubscribed: string[] };
}

// Per-recipient detail lists are capped so a large campaign cannot return an
// unbounded body; the dashboard notes when a list is truncated.
const STATS_RECIPIENT_CAP = 2000;

// Aggregate one campaign's analytics from campaign_sends (our send ledger),
// subscribers (unsubscribe state), and campaign_events (Resend's delivery and
// engagement events). Unique opens/clicks use COUNT(DISTINCT email) so repeat
// events do not inflate the rate; rates use delivered as the denominator where
// Resend reports it, falling back to sent.
async function campaignStats(env: Env, campaign: string, detail: boolean): Promise<CampaignStats> {
  const toN = (row: { n: number } | null): number => row?.n ?? 0;
  const count = (sql: string, ...binds: string[]): Promise<number> =>
    env.DB.prepare(sql)
      .bind(...binds)
      .first<{ n: number }>()
      .then(toN);

  const sent = await count(
    `SELECT COUNT(*) AS n FROM campaign_sends WHERE campaign_id=? AND status='sent'`,
    campaign,
  );
  const failed = await count(
    `SELECT COUNT(*) AS n FROM campaign_sends WHERE campaign_id=? AND status='failed'`,
    campaign,
  );
  const remaining = await remainingFor(env, campaign);
  const subscribed = toN(
    await env.DB.prepare(`SELECT COUNT(*) AS n FROM subscribers WHERE status='subscribed'`).first<{
      n: number;
    }>(),
  );
  const unsubscribed = await count(
    `SELECT COUNT(*) AS n FROM subscribers s WHERE s.status='unsubscribed'
       AND EXISTS (SELECT 1 FROM campaign_sends cs WHERE cs.campaign_id=? AND cs.email=s.email)`,
    campaign,
  );

  const uniqueEvent = (type: string): Promise<number> =>
    count(
      `SELECT COUNT(DISTINCT email) AS n FROM campaign_events WHERE campaign_id=? AND event_type=?`,
      campaign,
      type,
    );
  const totalEvent = (type: string): Promise<number> =>
    count(
      `SELECT COUNT(*) AS n FROM campaign_events WHERE campaign_id=? AND event_type=?`,
      campaign,
      type,
    );

  const delivered = await uniqueEvent("delivered");
  const bounced = await uniqueEvent("bounced");
  const complained = await uniqueEvent("complained");
  const uniqueOpens = await uniqueEvent("opened");
  const totalOpens = await totalEvent("opened");
  const uniqueClicks = await uniqueEvent("clicked");
  const totalClicks = await totalEvent("clicked");

  const topLinks =
    (
      await env.DB.prepare(
        `SELECT link_url AS url, COUNT(*) AS clicks FROM campaign_events
           WHERE campaign_id=? AND event_type='clicked' AND link_url IS NOT NULL
           GROUP BY link_url ORDER BY clicks DESC, url ASC LIMIT 10`,
      )
        .bind(campaign)
        .all<{ url: string; clicks: number }>()
    ).results ?? [];

  // Sent volume per UTC hour for the ramp/drain chart. substr(sent_at,1,13)
  // buckets the "YYYY-MM-DD HH" prefix.
  const sendsByHour =
    (
      await env.DB.prepare(
        `SELECT substr(sent_at, 1, 13) AS hour, COUNT(*) AS sent FROM campaign_sends
           WHERE campaign_id=? AND status='sent' GROUP BY hour ORDER BY hour ASC`,
      )
        .bind(campaign)
        .all<{ hour: string; sent: number }>()
    ).results ?? [];

  const rate = (a: number, b: number): number => (b > 0 ? a / b : 0);
  const base = delivered > 0 ? delivered : sent;
  const rates = {
    deliveryRate: rate(delivered, sent),
    openRate: rate(uniqueOpens, base),
    clickRate: rate(uniqueClicks, base),
    bounceRate: rate(bounced, sent),
    complaintRate: rate(complained, sent),
    unsubRate: rate(unsubscribed, sent),
  };

  const stats: CampaignStats = {
    totals: {
      subscribed,
      sent,
      failed,
      remaining,
      delivered,
      bounced,
      complained,
      uniqueOpens,
      totalOpens,
      uniqueClicks,
      totalClicks,
      unsubscribed,
    },
    rates,
    flags: { bounceHigh: rates.bounceRate >= 0.02, complaintHigh: rates.complaintRate >= 0.001 },
    topLinks,
    sendsByHour,
  };

  if (detail) {
    const emailsByEvent = async (type: string): Promise<string[]> =>
      (
        (
          await env.DB.prepare(
            `SELECT DISTINCT email FROM campaign_events WHERE campaign_id=? AND event_type=?
               ORDER BY email LIMIT ?`,
          )
            .bind(campaign, type, STATS_RECIPIENT_CAP)
            .all<{ email: string }>()
        ).results ?? []
      ).map((r) => r.email);
    const unsubscribedEmails = (
      (
        await env.DB.prepare(
          `SELECT s.email AS email FROM subscribers s WHERE s.status='unsubscribed'
             AND EXISTS (SELECT 1 FROM campaign_sends cs WHERE cs.campaign_id=? AND cs.email=s.email)
           ORDER BY s.email LIMIT ?`,
        )
          .bind(campaign, STATS_RECIPIENT_CAP)
          .all<{ email: string }>()
      ).results ?? []
    ).map((r) => r.email);
    stats.recipients = {
      opened: await emailsByEvent("opened"),
      clicked: await emailsByEvent("clicked"),
      bounced: await emailsByEvent("bounced"),
      unsubscribed: unsubscribedEmails,
    };
  }

  return stats;
}

// GET /api/campaign/stats?campaign=<id>[&detail=1]. ACCESS-gated: verifies the
// Cloudflare Access JWT (lib/access-jwt.ts) that Access injects on the gated
// route, NOT the admin token. Returns the campaign's analytics; detail=1 adds the
// per-recipient open/click/bounce/unsub lists (PII, Access-gated only). Fails
// closed (401) when Access is unconfigured or the JWT is missing/invalid.
async function handleCampaignStats(request: Request, env: Env): Promise<Response> {
  const identity =
    env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD
      ? await verifyAccessJwt(
          request.headers.get("Cf-Access-Jwt-Assertion") ?? "",
          { teamDomain: env.ACCESS_TEAM_DOMAIN, aud: env.ACCESS_AUD },
          Math.floor(Date.now() / 1000),
        )
      : null;
  if (!identity) return jsonResponse({ error: "unauthorized" }, 401);

  const url = new URL(request.url);
  const campaign = singleLine(url.searchParams.get("campaign") ?? "").slice(0, 100);
  if (!getCampaign(campaign)) return jsonResponse({ error: "unknown campaign" }, 400);

  const stats = await campaignStats(env, campaign, url.searchParams.get("detail") === "1");
  return jsonResponse({ campaign, viewer: identity.email, ...stats });
}

// ---- One tax on land: the /one-tax/ lookup (read-only, public) -------------

// The lookup logic lives in lib/one_tax.ts. A complete answer tells the browser
// it may keep it for an hour (a Worker's own response is not stored in the edge
// cache without the Cache API); a partial answer (parcel service down, tract
// missing) or any error is no-store. The upstream calls are edge-cached for a day
// inside lib/one_tax.ts. No rate limiter for now: the endpoints are read-only
// (spec 00_project_system/reference/superpowers/specs/2026-10-05-one-tax-page.md in
// colorado-compute-movement, "Out of scope").
function oneTaxResponse(reply: OneTaxReply): Response {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": reply.cacheable ? "public, max-age=3600" : "no-store",
  });
  applySecurityHeaders(headers);
  return new Response(JSON.stringify(reply.body), { status: reply.status, headers });
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/chat") {
      if (request.method !== "POST") return methodNotAllowed();
      return handleChat(request, env);
    }
    if (url.pathname === "/api/join") {
      if (request.method !== "POST") return methodNotAllowed();
      return handleJoin(request, env);
    }
    if (url.pathname === "/api/contact") {
      if (request.method !== "POST") return methodNotAllowed();
      return handleContact(request, env);
    }
    if (url.pathname === "/api/press") {
      if (request.method !== "POST") return methodNotAllowed();
      return handlePress(request, env);
    }
    if (url.pathname === "/api/feedback") {
      if (request.method !== "POST") return methodNotAllowed();
      return handleFeedback(request, env);
    }
    if (url.pathname === "/api/csp-report") {
      return handleCspReport(request, env);
    }
    if (url.pathname === "/api/unsubscribe") {
      if (request.method !== "GET" && request.method !== "POST") return methodNotAllowed();
      return handleUnsubscribe(request, env);
    }
    if (url.pathname === "/api/campaign/send") {
      if (request.method !== "POST") return methodNotAllowed();
      return handleCampaignSend(request, env);
    }
    if (url.pathname === "/api/resend-webhook") {
      if (request.method !== "POST") return methodNotAllowed();
      return handleResendWebhook(request, env);
    }
    if (url.pathname === "/api/campaign/stats") {
      if (request.method !== "GET") return methodNotAllowed("GET");
      return handleCampaignStats(request, env);
    }
    if (url.pathname === "/api/one-tax/lookup") {
      if (request.method !== "GET") return methodNotAllowed("GET");
      return oneTaxResponse(await oneTaxLookup(url.searchParams.get("q") ?? ""));
    }
    if (url.pathname === "/api/one-tax/point") {
      if (request.method !== "GET") return methodNotAllowed("GET");
      return oneTaxResponse(
        await oneTaxPoint(url.searchParams.get("lat"), url.searchParams.get("lon")),
      );
    }
    // Any other request that reaches the Worker falls through to assets. Copy
    // the asset response into a mutable one so the security headers attach
    // (responses returned by fetch() have immutable headers).
    const assetRes = await env.ASSETS.fetch(request);
    const out = new Response(assetRes.body, assetRes);
    applySecurityHeaders(out.headers);
    return out;
  },

  // Cron-triggered work (schedules in wrangler.jsonc). Each trigger invokes this
  // same handler; controller.cron distinguishes which one fired. Best-effort:
  // every branch logs its own failure and never throws.
  async scheduled(controller, env): Promise<void> {
    // Weekly CSP digest. Emails the maintainer only when a NEW violation type
    // appeared in the last 7 days, so a quiet week stays silent. Uses the existing
    // DB + JOIN_EMAIL bindings, so it stores no new credential.
    if (controller.cron === "0 15 * * 1") {
      const sinceIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      try {
        const digest = await buildCspDigest(env, sinceIso);
        if (digest) await sendCspDigestEmail(env, digest.subject, digest.body);
      } catch (err) {
        console.error("csp digest failed:", err instanceof Error ? err.message : err);
      }
      return;
    }

    // Launch send (launch-2026-06). The other crons drive a hands-off light ramp:
    // a warm-up wave capped at ~1,600 during the 16:00 UTC hour (10:00 MT), then a
    // per-minute drain from 17:00 UTC (11:00 MT). Guarded so a hands-off send
    // cannot misfire: it only runs on launch day (2026-06-29 UTC), can be killed
    // in under a minute via the LAUNCH_PAUSED secret, and stops once the ledger is
    // drained. sendCampaignBatch is idempotent, so a missed or extra fire never
    // double-sends. The date guard makes the recurring crons self-terminating: on
    // any later day this returns before touching D1.
    try {
      const t = new Date(controller.scheduledTime);
      const launchDay =
        t.getUTCFullYear() === 2026 && t.getUTCMonth() === 5 && t.getUTCDate() === 29;
      if (!launchDay || env.LAUNCH_PAUSED === "1") return;
      if ((await remainingFor(env, LAUNCH_CAMPAIGN_ID)) === 0) return;

      let limit = CAMPAIGN_MAX_BATCH;
      if (t.getUTCHours() === 16) {
        // Warm-up wave: bound the first hour to ~1,600 sends by ledger count.
        const WARMUP_CAP = 1600;
        const alreadySent = await countSentForCampaign(env, LAUNCH_CAMPAIGN_ID);
        if (alreadySent >= WARMUP_CAP) return;
        limit = Math.min(CAMPAIGN_MAX_BATCH, WARMUP_CAP - alreadySent);
      }
      await sendCampaignBatch(env, LAUNCH_CAMPAIGN_ID, limit);
    } catch (err) {
      console.error("launch send failed:", err instanceof Error ? err.message : err);
    }
  },
} satisfies ExportedHandler<Env>;
