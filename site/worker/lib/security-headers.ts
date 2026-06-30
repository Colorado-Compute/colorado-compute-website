// Single source of truth for the site's HTTP security headers. Two consumers
// read this module so the headers can never disagree:
//   1. worker/index.ts applies them to every Worker response.
//   2. public/_headers declares the same set for static pages (which are served
//      straight from Cloudflare assets and never run the Worker, because
//      wrangler.jsonc sets run_worker_first: ["/api/*"]).
// A parity test (test/unit/security-headers.test.ts) asserts public/_headers
// matches renderHeadersFile() below, so the two sources cannot silently drift.
//
// Pure and runtime-agnostic (imports nothing Workers-specific), so it is
// unit-testable in plain Node, the same pattern as worker/lib/validate.ts.

// The Content-Security-Policy, one directive per entry. The only external
// origins anything on the site loads are Cloudflare's: Turnstile
// (challenges.cloudflare.com) and the analytics beacon
// (static.cloudflareinsights.com for the script, cloudflareinsights.com for the
// RUM endpoint it posts to). Everything else (scripts, fonts, styles) is
// same-origin. script-src is strict: no 'unsafe-inline', because every page
// script is either a same-origin external module or one of the two named hosts.
// That invariant is enforced at build time: astro.config.mjs sets
// assetsInlineLimit so Astro emits hoisted island scripts as external
// /_astro/*.js files rather than inlining them (an inline <script> would be
// blocked by the enforcing policy set in CSP_HEADER_NAME below). A dist
// regression test (test/dom/no-inline-scripts.test.ts) asserts no inline script
// bodies survive a build, so this directive can never silently start blocking
// a script we ship.
// style-src keeps 'unsafe-inline' because Astro inlines small stylesheets and
// Turnstile injects inline styles; style injection is far lower risk than
// script injection. See SECURITY.md for the full rationale.
export const CSP_DIRECTIVES: readonly string[] = [
  "default-src 'self'",
  "script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://challenges.cloudflare.com",
  "font-src 'self'",
  "connect-src 'self' https://cloudflareinsights.com https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
  "report-uri /api/csp-report",
];

export const CSP_VALUE = CSP_DIRECTIVES.join("; ");

// The CSP is enforced: violations are blocked, and still reported to
// /api/csp-report (the report-uri directive fires in enforcing mode too), so the
// observability sink keeps logging anything blocked in production. Enforcing was
// made safe by externalizing every page script (no inline <script>, guaranteed
// by astro.config.mjs assetsInlineLimit and test/dom/no-inline-scripts.test.ts).
// To roll back to non-blocking observation, set this to
// "Content-Security-Policy-Report-Only" and the matching name in public/_headers
// (see SECURITY.md).
export const CSP_HEADER_NAME = "Content-Security-Policy";

// Non-CSP security headers, ordered. HSTS is apex-only (no includeSubDomains)
// and carries no preload directive: both are deliberate, conservative choices
// recorded in SECURITY.md.
export const STATIC_SECURITY_HEADERS: ReadonlyArray<readonly [string, string]> = [
  ["Strict-Transport-Security", "max-age=31536000"],
  ["X-Content-Type-Options", "nosniff"],
  ["X-Frame-Options", "DENY"],
  ["Referrer-Policy", "strict-origin-when-cross-origin"],
  ["Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()"],
  ["Cross-Origin-Opener-Policy", "same-origin"],
  // Cross-Origin-Resource-Policy is deliberately cross-origin, not same-origin.
  // Every resource on this site is public, so there is nothing to isolate against
  // a cross-origin reader; same-origin would instead block other sites from
  // embedding the /og and /share preview images (the site keeps Cloudflare
  // Hotlink Protection off for the same reason, to protect social previews). ZAP
  // alert 90004 accepts cross-origin when resources are intended to be shared, so
  // this resolves the finding without weakening anything real. Note: Cloudflare
  // _headers joins duplicate header values with a comma across matching rules
  // (no path-specificity override), so a single site-wide value is the only clean
  // option here; full rationale in SECURITY.md.
  ["Cross-Origin-Resource-Policy", "cross-origin"],
];

// The full ordered set both consumers write: the CSP first, then the rest.
export const ALL_SECURITY_HEADERS: ReadonlyArray<readonly [string, string]> = [
  [CSP_HEADER_NAME, CSP_VALUE],
  ...STATIC_SECURITY_HEADERS,
];

// Apply every security header to a Headers object (used for Worker responses).
export function applySecurityHeaders(headers: Headers): Headers {
  for (const [name, value] of ALL_SECURITY_HEADERS) headers.set(name, value);
  return headers;
}

// Render the canonical Cloudflare _headers body for the catch-all /* rule.
// public/_headers must equal this exactly; the parity test enforces it.
export function renderHeadersFile(): string {
  const lines = ["# Generated to match worker/lib/security-headers.ts.", "# Keep in sync; the parity test in test/unit/security-headers.test.ts enforces it.", "/*"];
  for (const [name, value] of ALL_SECURITY_HEADERS) lines.push(`  ${name}: ${value}`);
  return lines.join("\n") + "\n";
}
