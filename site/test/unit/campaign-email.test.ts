// Pure-function tests for the campaign email content and helpers. Runs in the
// fast unit project (plain Node), the same pattern as email-builder.security.
// Covers the compliance-critical properties (motto, every pledge present, the
// CAN-SPAM postal address, a visible one-click unsubscribe link, no em dash) and
// the personalization/escaping helpers.

import { describe, expect, it } from "vitest";

import { SCORECARD } from "../../src/lib/scorecard";
import {
  CAMPAIGN_FROM,
  CAMPAIGN_REPLY_TO,
  escapeHtml,
  greetingName,
  listUnsubscribeHeaders,
  POSTAL_ADDRESS,
  unsubscribeUrl,
} from "../../worker/lib/campaign";
import {
  buildScorecardHtml,
  buildScorecardText,
  SCORECARD_SUBJECT,
} from "../../worker/lib/campaigns/scorecard";
import {
  buildLaunchHtml,
  buildLaunchText,
  LAUNCH_SUBJECT,
} from "../../worker/lib/campaigns/launch";

// Built from a char code so the em-dash literal never appears in this source
// (the voice hook blocks the literal character in a prose file).
const EM_DASH = String.fromCharCode(0x2014);

const ctx = { firstName: "ada", unsubUrl: "https://coloradoai.us/api/unsubscribe?token=abc123" };

describe("campaign helpers", () => {
  it("greetingName falls back when blank and capitalizes the first letter", () => {
    expect(greetingName("")).toBe("there");
    expect(greetingName("   ")).toBe("there");
    expect(greetingName("brian")).toBe("Brian");
    expect(greetingName("Chi")).toBe("Chi");
  });

  it("greetingName falls back for email-like or letterless names", () => {
    // Some imported rows put an address or punctuation in the first-name field.
    expect(greetingName("kimothokamau@gmail")).toBe("there");
    expect(greetingName(".")).toBe("there");
    expect(greetingName("12345")).toBe("there");
  });

  it("unsubscribeUrl encodes the token", () => {
    expect(unsubscribeUrl("a b/c")).toBe(
      "https://coloradoai.us/api/unsubscribe?token=a%20b%2Fc",
    );
  });

  it("listUnsubscribeHeaders are RFC 8058 shaped", () => {
    const h = listUnsubscribeHeaders("https://coloradoai.us/api/unsubscribe?token=t");
    expect(h["List-Unsubscribe"]).toBe("<https://coloradoai.us/api/unsubscribe?token=t>");
    expect(h["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
  });

  it("escapeHtml neutralizes markup characters", () => {
    expect(escapeHtml('<b>"&')).toBe("&lt;b&gt;&quot;&amp;");
  });

  it("the sender is the campaign From on the sending subdomain", () => {
    expect(CAMPAIGN_FROM.email).toBe("updates@email.coloradoai.us");
    expect(CAMPAIGN_FROM.name).toBe("Paul Foley, Colorado Compute");
  });
});

describe("scorecard campaign content", () => {
  const text = buildScorecardText(ctx);
  const html = buildScorecardHtml(ctx);

  it("greets by the capitalized first name", () => {
    expect(text).toContain("Hi Ada,");
    expect(html).toContain("Hi Ada,");
  });

  it("carries the motto with its terminal period", () => {
    expect(text).toContain("AI to serve all Coloradans.");
    expect(html).toContain("AI to serve all Coloradans.");
  });

  it("contains every pledge's public text", () => {
    for (const group of SCORECARD) {
      for (const item of group.items) {
        expect(text).toContain(item.text);
        expect(html).toContain(item.text);
      }
    }
  });

  it("carries the CAN-SPAM postal address and the one-click unsubscribe URL", () => {
    expect(text).toContain(POSTAL_ADDRESS);
    expect(html).toContain(POSTAL_ADDRESS);
    expect(text).toContain(ctx.unsubUrl);
    expect(html).toContain(ctx.unsubUrl);
  });

  it("links the scorecard and join calls to action", () => {
    expect(html).toContain("https://coloradoai.us/framework/");
    expect(html).toContain("https://coloradoai.us/join/");
    expect(text).toContain("https://coloradoai.us/framework/");
  });

  it("shows the human reply-to contact", () => {
    expect(text).toContain(CAMPAIGN_REPLY_TO);
    expect(html).toContain(CAMPAIGN_REPLY_TO);
  });

  it("never contains an em dash (voice non-negotiable)", () => {
    expect(text).not.toContain(EM_DASH);
    expect(html).not.toContain(EM_DASH);
  });

  it("escapes a hostile recipient name in the HTML", () => {
    const evil = buildScorecardHtml({ firstName: "<script>", unsubUrl: ctx.unsubUrl });
    expect(evil).not.toContain("<script>");
    expect(evil).toContain("&lt;script&gt;");
  });

  it("has a non-empty subject", () => {
    expect(SCORECARD_SUBJECT.length).toBeGreaterThan(0);
  });
});

describe("launch campaign content", () => {
  const text = buildLaunchText(ctx);
  const html = buildLaunchHtml(ctx);
  // ctx omits origin, so the builder falls back to SITE_ORIGIN (the same path a
  // real send takes, since the handler never sets origin).
  const logoUrl = "https://coloradoai.us/brand/colorado-compute-mark-256.png";

  it("greets by the capitalized first name", () => {
    expect(text).toContain("Hi Ada,");
    expect(html).toContain("Hi Ada,");
  });

  it("carries the motto with its terminal period", () => {
    expect(text).toContain("AI to serve all Coloradans.");
    expect(html).toContain("AI to serve all Coloradans.");
  });

  it("carries the CAN-SPAM postal address and the one-click unsubscribe URL", () => {
    expect(html).toContain(POSTAL_ADDRESS);
    expect(html).toContain(ctx.unsubUrl);
  });

  it("renders the brand mark in the header and footer (and only there)", () => {
    expect(html.split(logoUrl).length - 1).toBe(2);
  });

  it("links the header mark to home with descriptive alt text", () => {
    expect(html).toContain(
      `<a href="https://coloradoai.us/" style="text-decoration:none;"><img src="${logoUrl}" alt="Colorado AI" width="44" height="44"`,
    );
  });

  it("renders the footer mark as a decorative (empty-alt) image", () => {
    expect(html).toContain(`<img src="${logoUrl}" alt="" width="32" height="32"`);
  });

  it("keeps the plain-text version image-free", () => {
    expect(text).not.toContain(logoUrl);
  });

  it("never contains an em dash (voice non-negotiable)", () => {
    expect(text).not.toContain(EM_DASH);
    expect(html).not.toContain(EM_DASH);
  });

  it("escapes a hostile recipient name in the HTML", () => {
    const evil = buildLaunchHtml({ firstName: "<script>", unsubUrl: ctx.unsubUrl });
    expect(evil).not.toContain("<script>");
    expect(evil).toContain("&lt;script&gt;");
  });

  it("has a non-empty subject", () => {
    expect(LAUNCH_SUBJECT.length).toBeGreaterThan(0);
  });
});
