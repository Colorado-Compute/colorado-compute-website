import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";

// Deep accessibility in a real browser, so the layout-dependent rules that
// jsdom can't run (notably color-contrast) are exercised here. Complements the
// fast structural axe pass in test/dom/a11y.test.ts.
const PAGES = ["/", "/opportunity/", "/compute/", "/alliance/", "/policies/", "/framework/", "/lead/", "/govern/", "/protect/", "/council/", "/partners/", "/primary/", "/election/", "/join/", "/invite/", "/feedback/", "/contact/", "/press/", "/about/", "/build/gpus/", "/build/models/", "/one-tax/", "/ai-for-all/"];

for (const path of PAGES) {
  test(`a11y: ${path} has no WCAG A/AA violations`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const summary = results.violations.map(
      (v) => `${v.id} (${v.impact}) x${v.nodes.length}`,
    );
    expect(summary, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });
}
