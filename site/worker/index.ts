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
  note: 2000,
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

async function sendJoinEmail(
  env: Env,
  fields: { name: string; email: string; organization: string; note: string; commitments: string[] },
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
  const note = String(form.get("note") ?? "")
    .trim()
    .slice(0, FIELD_LIMITS.note);
  const commitments = [...new Set(form.getAll("commitments").map(String))]
    .map((v) => COMMITMENT_LABELS.get(v))
    .filter((label): label is string => Boolean(label));

  if (name.length === 0 || !isPlausibleEmail(email)) {
    return redirect(url, "/join/", "invalid");
  }

  const token = String(form.get("cf-turnstile-response") ?? "");
  const ip = request.headers.get("CF-Connecting-IP");
  if (token.length === 0 || !(await verifyTurnstile(token, env.TURNSTILE_SECRET_KEY, ip))) {
    return redirect(url, "/join/", "verification");
  }

  try {
    await sendJoinEmail(env, { name, email, organization, note, commitments });
  } catch (err) {
    console.error("send_email failed:", err instanceof Error ? err.message : err);
    return redirect(url, "/join/", "delivery");
  }

  return redirect(url, "/join/thanks/");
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
    // Any other request that reaches the Worker falls through to assets.
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
