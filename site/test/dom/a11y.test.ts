import axe from "axe-core";
import { describe, expect, it } from "vitest";

import { contentPages } from "./pages";

// Structural accessibility over the built HTML. jsdom has no layout, so
// rendering-dependent rules (color-contrast) can't run here and are disabled;
// the Playwright pass (PR 3) covers contrast in a real browser. What remains is
// high-value and reliable: lang, document title, landmarks, headings, list
// structure, image alt text, form labels, and link/button names.
const AXE_OPTIONS: axe.RunOptions = {
  rules: { "color-contrast": { enabled: false } },
};

// Load a full built page into the global jsdom document (which axe needs for a
// real window/defaultView) without innerHTML or document.write.
function loadDocument(html: string): void {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const adopt = (node: Node) => document.importNode(node, true);
  document.documentElement.setAttribute(
    "lang",
    parsed.documentElement.getAttribute("lang") ?? "",
  );
  document.head.replaceChildren(...Array.from(parsed.head.childNodes).map(adopt));
  document.body.replaceChildren(...Array.from(parsed.body.childNodes).map(adopt));
}

describe("accessibility (axe-core, structural)", () => {
  it.each(contentPages().map((p) => [p.route, p.html] as const))(
    "%s has no axe violations",
    async (_route, html) => {
      loadDocument(html);
      const results = await axe.run(document, AXE_OPTIONS);
      const summary = results.violations.map(
        (v) => `${v.id} (${v.impact}) x${v.nodes.length}`,
      );
      expect(summary).toEqual([]);
    },
  );
});
