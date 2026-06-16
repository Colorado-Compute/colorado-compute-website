// Join-form Worker. With assets.run_worker_first set to ["/api/*"], static
// pages are served directly from assets and this Worker only runs for the
// form endpoint (plus any non-GET request that has no matching asset).
// Env and runtime types come from the generated worker-configuration.d.ts.

import { EmailMessage } from "cloudflare:email";
import { createMimeMessage, Mailbox } from "mimetext";
import { SCORECARD } from "../src/lib/scorecard";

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
};

// Checkbox values are mapped through this allowlist (built from the shared
// scorecard constant), so only these fixed strings can ever reach the email.
const COMMITMENT_LABELS = new Map(
  SCORECARD.flatMap((group) => group.items.map((item) => [item.id, `${item.short} (${group.label})`])),
);
const COMMITMENT_TOTAL = SCORECARD.reduce((n, group) => n + group.items.length, 0);

// Single-line fields are stripped of CR/LF so user input can never smuggle
// extra MIME headers into the message.
function singleLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function isPlausibleEmail(value: string): boolean {
  // Deliberately simple shape check (local@domain.tld, no spaces, no CR/LF).
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

// LinkedIn is optional. Empty input returns "". A non-empty value must parse as
// a linkedin.com profile URL (any subdomain, e.g. www. or regional in.) with a
// non-empty path; the scheme is added if the visitor omitted it. Returns the
// normalized URL, or null when a non-empty value is not a valid LinkedIn URL.
function normalizeLinkedIn(raw: string): string | null {
  const value = raw.trim();
  if (value.length === 0) return "";
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  const isLinkedIn = host === "linkedin.com" || host.endsWith(".linkedin.com");
  const hasPath = parsed.pathname.length > 1;
  if (!isLinkedIn || !hasPath) return null;
  return parsed.toString();
}

function redirect(url: URL, path: string, error?: string): Response {
  const target = new URL(path, url.origin);
  if (error) target.searchParams.set("error", error);
  return Response.redirect(target.toString(), 303);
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

async function handleJoin(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const form = await request.formData();

  // Honeypot: bots that fill the hidden field get a quiet success.
  const honeypot = String(form.get("website") ?? "");
  if (honeypot.length > 0) {
    return redirect(url, "/join/thanks/");
  }

  // Submit-speed check: the page stamps ts on load; instant posts are bots.
  const ts = Number(form.get("ts") ?? 0);
  if (ts > 0 && Date.now() - ts < MIN_SUBMIT_MS) {
    return redirect(url, "/join/", "verification");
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
  const commitmentIds = [...new Set(form.getAll("commitments").map(String))].filter((id) =>
    COMMITMENT_LABELS.has(id),
  );
  const commitmentLabels = commitmentIds.map((id) => COMMITMENT_LABELS.get(id) as string);

  if (name.length === 0 || !isPlausibleEmail(email)) {
    return redirect(url, "/join/", "invalid");
  }

  // LinkedIn is optional; when present it must be a linkedin.com profile URL.
  const linkedin = normalizeLinkedIn(linkedinRaw);
  if (linkedin === null) {
    return redirect(url, "/join/", "linkedin");
  }

  const token = String(form.get("cf-turnstile-response") ?? "");
  const ip = request.headers.get("CF-Connecting-IP");
  if (token.length === 0 || !(await verifyTurnstile(token, env.TURNSTILE_SECRET_KEY, ip))) {
    return redirect(url, "/join/", "verification");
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
    return redirect(url, "/join/", "delivery");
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

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/join") {
      if (request.method !== "POST") {
        return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
      }
      return handleJoin(request, env);
    }
    if (url.pathname === "/api/contact") {
      if (request.method !== "POST") {
        return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
      }
      return handleContact(request, env);
    }
    if (url.pathname === "/api/press") {
      if (request.method !== "POST") {
        return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
      }
      return handlePress(request, env);
    }
    // Any other request that reaches the Worker falls through to assets.
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
