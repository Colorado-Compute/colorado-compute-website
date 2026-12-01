// Shared constants and pure helpers for outbound subscriber campaigns (the bulk
// sends to the opted-in list, distinct from the form-notification emails in
// lib/email.ts). Pure and runtime-agnostic so it unit-tests in plain Node; the
// I/O (recipient selection, the send binding, the D1 writes) lives in index.ts.

import { singleLine } from "./validate";

// Campaign sender identity. The From lives on the onboarded Email Service
// sending subdomain (email.coloradoai.us) so bulk reputation stays off the root
// domain and paul@coloradocompute.org mail; the display name is the hybrid
// person-plus-brand form (highest opens). Reply-To is the canonical human
// address. The email here must match allowed_sender_addresses for CAMPAIGN_EMAIL
// in wrangler.jsonc.
export const CAMPAIGN_FROM = {
  email: "updates@email.coloradoai.us",
  name: "Paul Foley, Colorado Compute",
};
export const CAMPAIGN_REPLY_TO = "paul@coloradocompute.org";

// CAN-SPAM requires a valid physical postal address in every commercial message.
// A legal disclosure, so it carries the legal name, Colorado AI Action, with the
// trade name in parentheses (rename spec §2).
export const POSTAL_ADDRESS =
  "Colorado AI Action (Colorado Compute), 951 20th Street, Unit 2194, Denver, CO 80201";

// The site that hosts the unsubscribe endpoint and the public scorecard. The
// unsubscribe URL lives on the main site (coloradoai.us), not the sending
// subdomain; a List-Unsubscribe URL can point anywhere we control over HTTPS.
export const SITE_ORIGIN = "https://coloradoai.us";

// Per-subscriber one-click unsubscribe URL. token is the subscriber's
// unguessable unsub_token.
export function unsubscribeUrl(token: string, origin = SITE_ORIGIN): string {
  return `${origin}/api/unsubscribe?token=${encodeURIComponent(token)}`;
}

// RFC 8058 one-click-unsubscribe headers. List-Unsubscribe must carry an HTTPS
// URI (Cloudflare rejects http), and List-Unsubscribe-Post must be exactly this
// string. Both headers are on Cloudflare Email Service's allowlist. Gmail and
// Yahoo require these for bulk senders.
export function listUnsubscribeHeaders(unsubUrl: string): Record<string, string> {
  return {
    "List-Unsubscribe": `<${unsubUrl}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

// Friendly greeting from a raw first_name. Falls back to a neutral word when the
// name is blank, looks like an email address, or has no letters at all (some
// imported rows put an address or a stray "." in the first-name field). Otherwise
// upper-cases the first letter so a lowercased import like "brian" reads "Brian".
// CR/LF is stripped (defense in depth for the header-safe pipeline, though this
// value only ever lands in the body).
export function greetingName(firstName: string, fallback = "there"): string {
  const name = singleLine(firstName ?? "");
  if (!name || name.includes("@") || !/[A-Za-z]/.test(name)) return fallback;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

// Minimal HTML escaper for values interpolated into the campaign HTML (the
// recipient first name). Keeps a stray angle bracket or ampersand in a name from
// breaking the markup.
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
