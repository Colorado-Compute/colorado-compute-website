// Header-injection guard for the MIME email builder (OWASP A03). The form
// handlers already strip CR/LF from header-bound fields with singleLine; this
// pins the builder itself as a second layer, so the raw message can never carry
// an injected header even if a caller forgot to sanitize. Closes audit item 9
// (assert the raw MIME has no injected header), runs in the fast unit project.

import { describe, expect, it } from "vitest";

import { buildEmailRaw } from "../../worker/lib/email";

const base = {
  senderName: "Colorado Compute website",
  senderAddr: "join@coloradoai.us",
  to: "dest@example.com",
  subject: "Subject",
  replyTo: "user@example.com",
  bodyText: "Body line one\nBody line two",
};

describe("buildEmailRaw resists MIME header injection", () => {
  it("does not inject a header from a CR/LF-laden subject", () => {
    const raw = buildEmailRaw({ ...base, subject: "Hello\r\nBcc: evil@example.com" });
    expect(raw).not.toMatch(/^Bcc:/im);
    expect(raw.toLowerCase()).not.toContain("bcc: evil@example.com");
  });

  it("does not inject a header from a CR/LF-laden Reply-To", () => {
    const raw = buildEmailRaw({ ...base, replyTo: "user@example.com\r\nBcc: evil@example.com" });
    expect(raw).not.toMatch(/^Bcc:/im);
  });

  it("does not inject a header from a CR/LF-laden sender name", () => {
    const raw = buildEmailRaw({ ...base, senderName: "Name\r\nX-Injected: yes" });
    expect(raw).not.toMatch(/^X-Injected:/im);
  });

  it("preserves the multi-line plain-text body", () => {
    const raw = buildEmailRaw({ ...base, bodyText: "line1\nline2\nline3" });
    expect(raw).toContain("line1");
    expect(raw).toContain("line3");
  });

  it("produces a well-formed message with the recipient and an encoded subject", () => {
    // mimetext RFC 2047-encodes header values (e.g. Subject: =?utf-8?B?...?=),
    // which is itself a second defense against header injection: a CR/LF in a
    // header value is neutralized by the encoding even before singleLine runs.
    const raw = buildEmailRaw({ ...base, subject: "Movement join request: Ada" });
    expect(raw).toMatch(/^Subject:/im); // a Subject header exists (encoded form is fine)
    expect(raw.toLowerCase()).toContain("dest@example.com"); // recipient present
    // The encoded subject decodes back to the intended text.
    const m = raw.match(/^Subject:\s*=\?utf-8\?B\?([^?]+)\?=/im);
    if (m) expect(Buffer.from(m[1], "base64").toString("utf8")).toBe("Movement join request: Ada");
  });
});
