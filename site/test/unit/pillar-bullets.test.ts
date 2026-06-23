import { describe, expect, it } from "vitest";

import { PILLAR_PAGES } from "../../src/lib/pillar_pages";

// Pillar-detail cards may carry a bulleted `list` visual (added in PR #121 to
// make the copy scannable). Paul's rule: a card shows at most three bullets, so
// the list stays glanceable. This gate keeps that true as cards evolve, and as
// a separate session rewrites the Protect / Safe Harbor content. The list-item
// copy itself is exempt from the readability density gate, so this count check
// is the only automated guard on bullet length.
const MAX_BULLETS = 3;

describe("pillar card bullet lists", () => {
  it(`caps every list visual at ${MAX_BULLETS} bullets`, () => {
    const offenders: string[] = [];

    for (const page of PILLAR_PAGES) {
      page.claims.forEach((claim, claimIndex) => {
        claim.visuals.forEach((visual, visualIndex) => {
          if (visual.kind === "list" && visual.items.length > MAX_BULLETS) {
            offenders.push(
              `${page.slug} · claims[${claimIndex}] "${claim.claim}" · visuals[${visualIndex}] has ${visual.items.length} bullets`,
            );
          }
        });
      });
    }

    expect(
      offenders,
      `These cards exceed the ${MAX_BULLETS}-bullet cap (trim them in src/lib/pillar_pages.ts):\n${offenders.join("\n")}`,
    ).toEqual([]);
  });
});
