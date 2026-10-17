// Unit tests for the pure Resend mappers (no network). The send function itself
// is exercised against MSW in test/worker/campaign.test.ts.

import { describe, expect, it } from "vitest";

import { formatFrom, toResendPayload } from "../../worker/lib/resend";

describe("formatFrom", () => {
  it("quotes the display name (it contains a comma, a header special)", () => {
    expect(formatFrom({ email: "updates@email.coloradoai.us", name: "Paul Foley, Colorado Compute" })).toBe(
      '"Paul Foley, Colorado Compute" <updates@email.coloradoai.us>',
    );
  });

  it("escapes embedded quotes and backslashes in the name", () => {
    expect(formatFrom({ email: "a@b.co", name: 'A "B" \\ C' })).toBe('"A \\"B\\" \\\\ C" <a@b.co>');
  });
});

describe("toResendPayload", () => {
  const base = {
    from: { email: "updates@email.coloradoai.us", name: "Paul Foley, Colorado Compute" },
    to: "person@example.com",
    replyTo: "paul@coloradoai.us",
    subject: "Hi",
    text: "plain",
    html: "<p>rich</p>",
  };

  it("maps replyTo to reply_to and carries the core fields", () => {
    const p = toResendPayload(base);
    expect(p.reply_to).toBe("paul@coloradoai.us");
    expect(p).not.toHaveProperty("replyTo");
    expect(p.to).toBe("person@example.com");
    expect(p.subject).toBe("Hi");
    expect(p.text).toBe("plain");
    expect(p.html).toBe("<p>rich</p>");
    expect(p.from).toBe('"Paul Foley, Colorado Compute" <updates@email.coloradoai.us>');
  });

  it("passes custom headers through when present", () => {
    const headers = {
      "List-Unsubscribe": "<https://coloradoai.us/api/unsubscribe?token=x>",
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    };
    expect(toResendPayload({ ...base, headers }).headers).toEqual(headers);
  });

  it("omits the headers key when there are none", () => {
    expect(toResendPayload(base)).not.toHaveProperty("headers");
    expect(toResendPayload({ ...base, headers: {} })).not.toHaveProperty("headers");
  });

  it("passes campaign tags through when present", () => {
    const tags = [{ name: "campaign_id", value: "launch-2026-06" }];
    expect(toResendPayload({ ...base, tags }).tags).toEqual(tags);
  });

  it("omits the tags key when there are none", () => {
    expect(toResendPayload(base)).not.toHaveProperty("tags");
    expect(toResendPayload({ ...base, tags: [] })).not.toHaveProperty("tags");
  });
});
