import { describe, expect, it } from "vitest";

import {
  filterCommitmentIds,
  isPlausibleEmail,
  normalizeLinkedIn,
  singleLine,
} from "../../worker/lib/validate";

describe("singleLine", () => {
  it("collapses CR/LF runs to a single space and trims", () => {
    expect(singleLine("Ada\r\nLovelace")).toBe("Ada Lovelace");
    expect(singleLine("a\n\n\nb")).toBe("a b");
    expect(singleLine("  padded  ")).toBe("padded");
  });

  it("defeats MIME header injection by removing newlines", () => {
    expect(singleLine("Real Name\r\nBcc: evil@example.com")).not.toMatch(/[\r\n]/);
  });
});

describe("isPlausibleEmail", () => {
  it.each(["ada@example.com", "a.b+tag@sub.domain.io", "x@y.co"])(
    "accepts %s",
    (value) => expect(isPlausibleEmail(value)).toBe(true),
  );

  it.each(["", "not-an-email", "a@b", "a@b.c", "spaces in@x.com", "a@b .com"])(
    "rejects %s",
    (value) => expect(isPlausibleEmail(value)).toBe(false),
  );
});

describe("normalizeLinkedIn", () => {
  it("returns an empty string for empty/whitespace input (optional field)", () => {
    expect(normalizeLinkedIn("")).toBe("");
    expect(normalizeLinkedIn("   ")).toBe("");
  });

  it("adds a scheme when omitted", () => {
    expect(normalizeLinkedIn("linkedin.com/in/ada")).toBe("https://linkedin.com/in/ada");
  });

  it.each([
    "https://www.linkedin.com/in/ada",
    "https://in.linkedin.com/in/ada",
    "http://linkedin.com/in/ada",
  ])("accepts the LinkedIn URL %s", (value) => {
    expect(normalizeLinkedIn(value)).not.toBeNull();
  });

  it.each([
    "https://example.com/ada", // not LinkedIn
    "https://linkedin.com", // no profile path
    "https://linkedin.com.evil.com/in/ada", // lookalike host
    "https://example com/oops", // unparseable
  ])("rejects %s with null", (value) => {
    expect(normalizeLinkedIn(value)).toBeNull();
  });
});

describe("filterCommitmentIds", () => {
  const allowed = new Set(["a", "b", "c"]);

  it("keeps only allowlisted ids, in submission order", () => {
    expect(filterCommitmentIds(["c", "a", "x"], allowed)).toEqual(["c", "a"]);
  });

  it("dedupes repeated ids", () => {
    expect(filterCommitmentIds(["a", "a", "b", "a"], allowed)).toEqual(["a", "b"]);
  });

  it("returns an empty array when nothing matches", () => {
    expect(filterCommitmentIds(["x", "y"], allowed)).toEqual([]);
  });
});
