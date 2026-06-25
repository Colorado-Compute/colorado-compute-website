// Unit guards for the CSP sink helpers (worker/lib/csp.ts), the pure half of the
// CSP violation pipeline. Two properties matter here: (1) normalization is
// PII-minimizing and cardinality-bounding (query strings dropped, blocked URLs
// collapsed to scheme+host), so the stored row can never carry an identifier and
// a flood of unique URLs cannot blow up the table; (2) the digest stays silent
// when nothing new appeared. Runs in the fast unit project (plain Node).

import { describe, expect, it } from "vitest";

import {
  buildCspDigestEmail,
  type CspDigestRow,
  cspSignature,
  normalizeBlockedUri,
  normalizeDirective,
  normalizeDocumentPath,
  parseCspReport,
} from "../../worker/lib/csp";

describe("normalizeBlockedUri", () => {
  it("collapses a URL to scheme+host and drops the path and query", () => {
    expect(normalizeBlockedUri("https://evil.example/a.js?token=secret123")).toBe(
      "https://evil.example",
    );
    expect(normalizeBlockedUri("https://evil.example/b.js")).toBe("https://evil.example");
  });

  it("passes through non-URL keywords, lowercased", () => {
    expect(normalizeBlockedUri("inline")).toBe("inline");
    expect(normalizeBlockedUri("EVAL")).toBe("eval");
  });

  it("never stores a query string that could carry an identifier", () => {
    expect(normalizeBlockedUri("https://x.example/p?email=a@b.com")).not.toContain("@");
    expect(normalizeBlockedUri("https://x.example/p?email=a@b.com")).not.toContain("?");
  });

  it("handles empty input", () => {
    expect(normalizeBlockedUri("")).toBe("(empty)");
  });
});

describe("normalizeDocumentPath", () => {
  it("reduces a same-origin URL to its path, dropping the query", () => {
    expect(normalizeDocumentPath("https://coloradoai.us/framework/?ref=x")).toBe("/framework/");
  });

  it("keeps a bare path but strips any query or fragment", () => {
    expect(normalizeDocumentPath("/join/?utm=y")).toBe("/join/");
    expect(normalizeDocumentPath("")).toBe("/");
  });
});

describe("normalizeDirective", () => {
  it("takes the first token, lowercased", () => {
    expect(normalizeDirective("script-src-elem")).toBe("script-src-elem");
    expect(normalizeDirective("SCRIPT-SRC https://x")).toBe("script-src");
    expect(normalizeDirective("")).toBe("unknown");
  });
});

describe("parseCspReport", () => {
  const report = (over: Record<string, unknown> = {}) => ({
    "csp-report": {
      "document-uri": "https://coloradoai.us/",
      "violated-directive": "script-src",
      "effective-directive": "script-src-elem",
      "blocked-uri": "https://cdn.evil.example/x.js",
      ...over,
    },
  });

  it("prefers effective-directive and normalizes the parts", () => {
    const v = parseCspReport(report());
    expect(v).not.toBeNull();
    expect(v?.directive).toBe("script-src-elem");
    expect(v?.blockedUri).toBe("https://cdn.evil.example");
    expect(v?.documentUri).toBe("/");
    expect(v?.signature).toBe(cspSignature("script-src-elem", "https://cdn.evil.example", "/"));
  });

  it("returns null for non-objects and bodies without a csp-report", () => {
    expect(parseCspReport(null)).toBeNull();
    expect(parseCspReport("nope")).toBeNull();
    expect(parseCspReport({})).toBeNull();
    expect(parseCspReport({ "csp-report": "x" })).toBeNull();
  });

  it("returns null when there is neither a directive nor a blocked target", () => {
    expect(
      parseCspReport({ "csp-report": { "document-uri": "https://coloradoai.us/" } }),
    ).toBeNull();
  });

  it("falls back to violated-directive when effective-directive is absent", () => {
    const v = parseCspReport(report({ "effective-directive": undefined }));
    expect(v?.directive).toBe("script-src");
  });
});

describe("buildCspDigestEmail", () => {
  const row = (over: Partial<CspDigestRow> = {}): CspDigestRow => ({
    directive: "script-src-elem",
    blocked_uri: "https://cdn.evil.example",
    document_uri: "/",
    count: 3,
    first_seen: "2026-06-20T00:00:00.000Z",
    last_seen: "2026-06-23T00:00:00.000Z",
    ...over,
  });

  it("returns null when nothing new appeared (stay silent)", () => {
    expect(buildCspDigestEmail([], { signatures: 5, reports: 99 })).toBeNull();
  });

  it("summarizes the new rows with a count-aware subject", () => {
    const out = buildCspDigestEmail([row()], { signatures: 4, reports: 12 });
    expect(out).not.toBeNull();
    expect(out?.subject).toContain("1 new violation type");
    expect(out?.body).toContain("script-src-elem");
    expect(out?.body).toContain("https://cdn.evil.example");
    expect(out?.body).toContain("Distinct violation types on record: 4");
  });

  it("pluralizes the subject for multiple new types", () => {
    const out = buildCspDigestEmail([row(), row({ directive: "img-src" })], {
      signatures: 4,
      reports: 12,
    });
    expect(out?.subject).toContain("2 new violation types");
  });
});
