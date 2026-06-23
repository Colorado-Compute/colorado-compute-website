// Security-focused regression tests for the pure input validators. These extend
// (do not duplicate) test/unit/validate.test.ts: the base file covers the happy
// paths and a couple of rejections; this file pins the adversarial edges that
// matter for the threat model, so a future "simplification" of a validator
// cannot quietly reopen a hole. Maps to OWASP A03 (Injection) and the
// email-header-injection and open-redirect surfaces.

import { describe, expect, it } from "vitest";

import {
  filterCommitmentIds,
  isPlausibleEmail,
  normalizeLinkedIn,
  singleLine,
} from "../../worker/lib/validate";

// singleLine is the one defense that protects every header-bound email field
// (name, subject, organization, outlet, and the email itself) from MIME header
// injection. Worker integration tests do not capture outbound MIME, so the
// guarantee is pinned here at the unit level: after cleaning, no CR or LF can
// survive, which is exactly what would be needed to smuggle an extra header.
describe("singleLine: MIME header-injection vectors", () => {
  it.each([
    "Real Name\r\nBcc: evil@example.com",
    "Real Name\nBcc: evil@example.com",
    "Real Name\rBcc: evil@example.com",
    "A\n\n\nB\r\r\rC",
    "Subject: spam\nContent-Type: text/html",
    "\r\nleading-break",
    "trailing-break\r\n",
  ])("strips every CR/LF so no header can be injected: %j", (payload) => {
    const cleaned = singleLine(payload);
    expect(cleaned).not.toMatch(/[\r\n]/);
  });

  it("preserves the visible text while removing only the breaks", () => {
    expect(singleLine("Ada\r\nBcc: x@y.com")).toBe("Ada Bcc: x@y.com");
  });

  // Documents the threat model deliberately: Unicode line/paragraph separators
  // are NOT SMTP line terminators (only the bytes CR and LF are), so they are
  // not header-injection vectors and singleLine is right to leave them. This
  // test guards against a future "fix" that broadens the regex on a false alarm.
  it("leaves non-CRLF unicode separators intact (not wire-level line breaks)", () => {
    expect(singleLine("A B C")).toBe("A B C");
  });
});

describe("isPlausibleEmail: rejects injection-bearing addresses", () => {
  it.each([
    "ada@example.com\nBcc: evil@example.com",
    "ada@example.com\r\nSubject: x",
    "ada @example.com",
    "two addresses@x.com, evil@y.com",
  ])("rejects %j", (value) => {
    expect(isPlausibleEmail(value)).toBe(false);
  });
});

// The LinkedIn field is reflected into the join email and the D1 row, so a
// non-LinkedIn or scheme-smuggling value must never normalize. These pin the
// host-confusion classics (lookalike domains, userinfo @-tricks, javascript:).
describe("normalizeLinkedIn: host-confusion and scheme smuggling", () => {
  it.each([
    "https://linkedin.com.evil.com/in/ada", // lookalike suffix
    "https://www.linkedin.com.evil.com/in/ada", // lookalike with subdomain
    "https://evil.com/linkedin.com/in/ada", // path, not host
    "https://linkedin.com@evil.com/in/ada", // userinfo trick: real host is evil.com
    "javascript:alert(1)", // scheme smuggling
    "data:text/html,<script>1</script>",
    "https://notlinkedin.com/in/ada",
  ])("returns null for %j", (value) => {
    expect(normalizeLinkedIn(value)).toBeNull();
  });

  it("still accepts a genuine profile URL (no false positive)", () => {
    expect(normalizeLinkedIn("https://www.linkedin.com/in/ada")).not.toBeNull();
  });
});

// The commitment allowlist is what stops arbitrary attacker strings from
// reaching the email body and the D1 row. Confirm junk and prototype-pollution
// style keys are filtered, not just unknown ids.
describe("filterCommitmentIds: only allowlisted ids survive", () => {
  const allowed = new Set(["federal-investment", "council-90-days"]);

  it("drops unknown ids and keeps allowlisted ones in order", () => {
    expect(
      filterCommitmentIds(
        ["council-90-days", "federal-investment", "drop-table", "<script>"],
        allowed,
      ),
    ).toEqual(["council-90-days", "federal-investment"]);
  });

  it("drops prototype-pollution style keys (Set.has is false for them)", () => {
    expect(filterCommitmentIds(["__proto__", "constructor", "prototype"], allowed)).toEqual([]);
  });
});
