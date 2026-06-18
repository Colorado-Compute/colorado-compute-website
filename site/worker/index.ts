// Join-form Worker. With assets.run_worker_first set to ["/api/*"], static
// pages are served directly from assets and this Worker only runs for the
// form endpoint (plus any non-GET request that has no matching asset).
// Env and runtime types come from the generated worker-configuration.d.ts.

import { EmailMessage } from "cloudflare:email";
import { createMimeMessage, Mailbox } from "mimetext";
import { SCORECARD } from "../src/lib/scorecard";
import { applySecurityHeaders } from "./lib/security-headers";
import {
  filterCommitmentIds,
  isPlausibleEmail,
  normalizeLinkedIn,
  singleLine,
} from "./lib/validate";

// Form notifications go to this already-verified Email Routing destination, so
// delivery works on deploy. The public site contact is paul@coloradoai.us
// (EMAIL_PAUL in src/lib/site.ts). Must match destination_address in wrangler.jsonc.
const DESTINATION = "paul@coloradostartups.org";
// Sender must live on the Email Routing zone (coloradoai.us).
const SENDER = "join@coloradoai.us";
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

function methodNotAllowed(): Response {
  const headers = new Headers({ Allow: "POST" });
  applySecurityHeaders(headers);
  return new Response("Method not allowed", { status: 405, headers });
}

// CSP violation sink. While the policy ships in Report-Only mode the browser
// POSTs any violation here; we log a compact summary to observability (so we
// can confirm the policy is clean before enforcing) and store nothing.
async function handleCspReport(request: Request): Promise<Response> {
  if (request.method !== "POST") return methodNotAllowed();
  try {
    const body = await request.text();
    if (body) console.warn("csp-report:", body.slice(0, 2000));
  } catch {
    // A malformed or empty report is not worth failing over.
  }
  const headers = new Headers();
  applySecurityHeaders(headers);
  return new Response(null, { status: 204, headers });
}

// Per-visitor throttle on the form endpoints, keyed on the visitor IP and the
// specific form so the three forms have independent budgets. Returns true when
// the visitor is over the limit. Fails OPEN: any limiter error is logged and
// treated as "allowed", because a rate-limiter hiccup must never block a real
// supporter (Turnstile remains the authoritative bot gate). The binding is only
// enforced on Cloudflare's network, not in local dev.
async function isRateLimited(request: Request, env: Env, path: string): Promise<boolean> {
  try {
    const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
    const { success } = await env.FORM_RATE_LIMIT.limit({ key: `${ip}:${path}` });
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
  const msg = createMimeMessage();
  msg.setSender({ name: "Colorado AI website", addr: SENDER });
  msg.setRecipient(DESTINATION);
  msg.setSubject(`Movement join request: ${fields.name}`);
  msg.setHeader("Reply-To", new Mailbox(fields.email));
  msg.addMessage({
    contentType: "text/plain",
    data: [
      "New join request from coloradoai.us.",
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

  const message = new EmailMessage(SENDER, DESTINATION, msg.asRaw());
  await env.JOIN_EMAIL.send(message);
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
  const msg = createMimeMessage();
  msg.setSender({ name: "Colorado AI website", addr: SENDER });
  msg.setRecipient(DESTINATION);
  msg.setSubject(`Website contact: ${fields.subject}`);
  msg.setHeader("Reply-To", new Mailbox(fields.email));
  msg.addMessage({
    contentType: "text/plain",
    data: [
      "New contact message from coloradoai.us.",
      "",
      `Name: ${fields.name}`,
      `Email: ${fields.email}`,
      `Subject: ${fields.subject}`,
      "",
      "Message:",
      fields.message,
    ].join("\n"),
  });

  // Reuses the JOIN_EMAIL binding: despite the name, it is a generic Email
  // Routing send to DESTINATION, shared by the join and contact forms.
  const message = new EmailMessage(SENDER, DESTINATION, msg.asRaw());
  await env.JOIN_EMAIL.send(message);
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
  const msg = createMimeMessage();
  msg.setSender({ name: "Colorado AI website", addr: SENDER });
  msg.setRecipient(DESTINATION);
  msg.setSubject(`Press inquiry: ${fields.name}`);
  msg.setHeader("Reply-To", new Mailbox(fields.email));
  msg.addMessage({
    contentType: "text/plain",
    data: [
      "New press inquiry from coloradoai.us.",
      "",
      `Name: ${fields.name}`,
      `Email: ${fields.email}`,
      `Outlet: ${fields.outlet || "(none given)"}`,
      "",
      "Message:",
      fields.message,
    ].join("\n"),
  });

  // Reuses the JOIN_EMAIL binding: despite the name, it is a generic Email
  // Routing send to DESTINATION, shared by the join, contact, and press forms.
  const message = new EmailMessage(SENDER, DESTINATION, msg.asRaw());
  await env.JOIN_EMAIL.send(message);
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
  const msg = createMimeMessage();
  msg.setSender({ name: "Colorado AI website", addr: SENDER });
  msg.setRecipient(DESTINATION);
  msg.setSubject(`Movement feedback from ${fields.name}`);
  msg.setHeader("Reply-To", new Mailbox(fields.email));
  msg.addMessage({
    contentType: "text/plain",
    data: [
      "New feedback from coloradoai.us.",
      "",
      `Name: ${fields.name}`,
      `Email: ${fields.email}`,
      "",
      "Feedback:",
      fields.feedback,
    ].join("\n"),
  });

  // Reuses the JOIN_EMAIL binding: despite the name, it is a generic Email
  // Routing send to DESTINATION, shared by the join, contact, press, and
  // feedback forms.
  const message = new EmailMessage(SENDER, DESTINATION, msg.asRaw());
  await env.JOIN_EMAIL.send(message);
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

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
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
      return handleCspReport(request);
    }
    // Any other request that reaches the Worker falls through to assets. Copy
    // the asset response into a mutable one so the security headers attach
    // (responses returned by fetch() have immutable headers).
    const assetRes = await env.ASSETS.fetch(request);
    const out = new Response(assetRes.body, assetRes);
    applySecurityHeaders(out.headers);
    return out;
  },
} satisfies ExportedHandler<Env>;
