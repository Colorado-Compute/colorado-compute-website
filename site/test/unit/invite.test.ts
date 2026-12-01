import { describe, expect, it } from "vitest";

import { MESSAGES, TALKING_POINTS, SHARE_LINKS, GRAPHICS, JOIN_URL } from "../../src/lib/invite";

const allCopy = [...MESSAGES.map((m) => m.body), ...TALKING_POINTS];

describe("invite copy", () => {
  // The universal, context-free voice rules (cf. test/dom/content.test.ts).
  const banned: Array<[string, RegExp]> = [
    ["em dash (no em dashes, ever)", /—/],
    ["banned term 'Big Tech'", /\bBig Tech\b/],
    ["'Stand with us.' fragment", /Stand with us\./],
  ];

  it.each(banned)("contains no %s", (_label, re) => {
    const hits = allCopy.filter((text) => re.test(text));
    expect(hits).toEqual([]);
  });

  it("routes every message to the join page (no embedded contact email)", () => {
    for (const m of MESSAGES) {
      expect(m.body).toContain(JOIN_URL);
      expect(m.body).not.toMatch(/@/); // no email address embedded
    }
  });
});

describe("MESSAGES", () => {
  it("has unique, form-safe ids", () => {
    const ids = MESSAGES.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  });

  it("gives every message a label, channel, icon, and body", () => {
    for (const m of MESSAGES) {
      for (const field of [m.label, m.channel, m.icon, m.body]) {
        expect(field.trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe("SHARE_LINKS", () => {
  it("only points at canonical https coloradocompute.org URLs", () => {
    expect(SHARE_LINKS.length).toBeGreaterThan(0);
    for (const link of SHARE_LINKS) {
      expect(link.label.trim().length).toBeGreaterThan(0);
      expect(link.url).toMatch(/^https:\/\/coloradocompute\.org\//);
    }
  });
});

describe("GRAPHICS", () => {
  it("uses site-absolute png sources with download names and real dimensions", () => {
    expect(GRAPHICS.length).toBe(4);
    for (const g of GRAPHICS) {
      expect(g.src).toMatch(/^\/.+\.png$/);
      expect(g.download).toMatch(/\.png$/);
      expect(g.width).toBeGreaterThan(0);
      expect(g.height).toBeGreaterThan(0);
    }
  });

  it("has unique download filenames", () => {
    const names = GRAPHICS.map((g) => g.download);
    expect(new Set(names).size).toBe(names.length);
  });
});
