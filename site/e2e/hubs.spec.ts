import { expect, test } from "./fixtures";

// Interactive browser tests for Wave 2B hubs (/compute/, /alliance/, /policies/).

test("compute hub updates ladder XP, solar capital stack, and solar calendar", async ({ page }) => {
  await page.goto("/compute/");

  await page.locator('[data-rung-btn="4"]').click();
  await expect(page.locator("[data-xp-label]")).toHaveText("Level 4 of 5 · 80% Ladder Progression");
  await expect(page.locator("[data-rung-title]")).toHaveText("Rung 4: Planetary computer");

  await page.locator('[data-stack-id="high"]').click();
  await expect(page.locator("[data-stack-total]")).toHaveText("$93.00M");

  await page.locator('[data-solar-preset="2026-03-20"]').click();
  await expect(page.locator("[data-solar-doy]")).toHaveText("Monena 1, 11726");
  await expect(page.locator("[data-solar-block]")).toContainText("Q1 Northward (Day 1/365)");

  await page.locator('[data-solar-preset="2026-12-31"]').click();
  await expect(page.locator("[data-solar-doy]")).toHaveText("Decena 11, 11726");
  await expect(page.locator("[data-solar-week]")).toContainText("Still 1");

  await page.locator('[data-cal-mode="roman"]').click();
  await expect(page.locator("[data-solar-doy]")).toHaveText("Dec 31, 2026");
  await expect(page.locator("[data-lbl-block]")).toHaveText("ISO Date");
});

test("alliance hub keeps corridor SVG labels unclipped and updates charter state", async ({
  page,
}) => {
  await page.goto("/alliance/");

  const svg = page.locator(".al-svg");
  const lastLabel = page.locator(".al-svg text").last();
  await expect(lastLabel).toBeVisible();
  const svgBox = await svg.boundingBox();
  const labelBox = await lastLabel.boundingBox();
  expect(svgBox).not.toBeNull();
  expect(labelBox).not.toBeNull();
  expect(labelBox!.x + labelBox!.width).toBeLessThanOrEqual(svgBox!.x + svgBox!.width);

  await page.locator('[data-city-id="denver"]').click();
  await expect(page.locator("[data-city-title]")).toHaveText("City and County of Denver");
  await expect(page.locator("[data-city-badge]")).toHaveText("Capital Civic Savings");

  await page.locator("[data-toggle-unlock]").click();
  await expect(page.locator("[data-alliance-xp-label]")).toHaveText(
    "3 of 6 Jurisdictions Modeled · 50% Corridor Coverage",
  );

  await page.locator("[data-toggle-unlock]").click();
  await expect(page.locator("[data-alliance-xp-label]")).toHaveText(
    "2 of 6 Jurisdictions Modeled · 33% Corridor Coverage",
  );
});

test("policies hub updates penalty simulator, Solo-LLC gate, and brief explorer", async ({
  page,
}) => {
  await page.goto("/policies/");

  await page.locator('[data-rev-m="10000"]').click();
  await expect(page.locator("[data-pen-rev]")).toHaveText("$10B");
  await expect(page.locator("[data-pen-low]")).toHaveText("$500M");
  await expect(page.locator("[data-pen-high]")).toHaveText("$700M");

  await page.locator('[data-claim-usd="75000"]').click();
  await expect(page.locator("[data-llc-amt]")).toHaveText("$75,000");
  await expect(page.locator("[data-llc-current]")).toContainText("Blocked above $15,000 today");

  await page.locator('[data-brief-id="square-co"]').click();
  await expect(page.locator("[data-brief-head]")).toContainText("104.05°W");
  await expect(page.locator("[data-metric-val]").nth(2)).toHaveText(
    "$1.7B to $2.0B · 550 to 650 mi · 3,500 to 5,500 MW",
  );
});
