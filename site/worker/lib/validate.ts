// Pure, runtime-agnostic input helpers for the join/contact Worker. Extracted
// from worker/index.ts so they can be unit-tested in plain Node: index.ts
// imports "cloudflare:email", which only resolves inside the Workers runtime,
// so importing index.ts from a Node test would crash on load. index.ts
// re-imports these; behavior is unchanged.

// Single-line fields are stripped of CR/LF so user input can never smuggle
// extra MIME headers into the message.
export function singleLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

export function isPlausibleEmail(value: string): boolean {
  // Deliberately simple shape check (local@domain.tld, no spaces, no CR/LF).
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

// LinkedIn is optional. Empty input returns "". A non-empty value must parse as
// a linkedin.com profile URL (any subdomain, e.g. www. or regional in.) with a
// non-empty path; the scheme is added if the visitor omitted it. Returns the
// normalized URL, or null when a non-empty value is not a valid LinkedIn URL.
export function normalizeLinkedIn(raw: string): string | null {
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

// Dedupe submitted checkbox values and keep only ids present in the allowlist,
// preserving submission order. `allowed` is anything with a `has` lookup (the
// COMMITMENT_LABELS Map in index.ts, or a Set in tests).
export function filterCommitmentIds(
  raw: Iterable<string>,
  allowed: { has(id: string): boolean },
): string[] {
  return [...new Set(raw)].filter((id) => allowed.has(id));
}
