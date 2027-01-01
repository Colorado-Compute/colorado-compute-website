import { describe, expect, it } from "vitest";

import {
  COMPUTE_LADDER,
  QUANTUM_BESIDE,
  SOLAR_SCENARIOS,
  toColoradoSolar,
  toHoloceneEarth,
} from "../../src/lib/compute_hub";

describe("compute hub ladder and scenarios", () => {
  it("keeps the locked 5-rung Compute Ladder names and order", () => {
    expect(COMPUTE_LADDER.map((r) => r.name)).toEqual([
      "Personal computer",
      "Data center",
      "Solar computer",
      "Planetary computer",
      "Star computer",
    ]);
    expect(QUANTUM_BESIDE.name).toBe("Quantum");
  });

  it("keeps all Solar Campus scenarios at $0 new state general fund", () => {
    for (const sc of SOLAR_SCENARIOS) {
      expect(sc.stateGeneralFund).toBe("$0");
      expect(sc.privateAndTaxCreditPct + sc.grantsAndMatchPct + sc.vendorDiscountPct).toBe(100);
    }
  });
});

describe("Holocene Earth Calendar converter", () => {
  it("anchors 2026-03-20 as Monena 1, 11726 (Seed 2)", () => {
    const res = toHoloceneEarth("2026-03-20");
    expect(res.holoceneYear).toBe(11726);
    expect(res.dayOfYear).toBe(1);
    expect(res.monthName).toBe("Monena");
    expect(res.dayInMonth).toBe(1);
    expect(res.lunarDayLabel).toBe("Seed 2");
    expect(res.isCardinal).toBe(true);
  });

  it("lands Summer Solstice, Autumn Equinox, and Winter Solstice on Day 1 in 2026", () => {
    const su = toHoloceneEarth("2026-06-21");
    expect(su.monthName).toBe("Tetrena");
    expect(su.dayInMonth).toBe(1);
    expect(su.lunarDayLabel).toBe("First");
    const au = toHoloceneEarth("2026-09-22");
    expect(au.monthName).toBe("Heptena");
    expect(au.dayInMonth).toBe(1);
    expect(au.lunarDayLabel).toBe("Glow 4");
    const wi = toHoloceneEarth("2026-12-21");
    expect(wi.monthName).toBe("Decena");
    expect(wi.dayInMonth).toBe(1);
    expect(wi.lunarDayLabel).toBe("Glow 5");
  });

  it("maps 2026-12-31 accurately to Still 1, Decena 11, 11726", () => {
    const res = toHoloceneEarth("2026-12-31");
    expect(res.dayOfYear).toBe(287);
    expect(res.monthName).toBe("Decena");
    expect(res.dayInMonth).toBe(11);
    expect(res.lunarDayLabel).toBe("Still 1");
    expect(res.formattedFull).toBe("Still 1, Decena 11, 11726");
  });

  it("handles 2028 leap year (11728) with 366 days and Dodena 30", () => {
    const start = toHoloceneEarth("2028-03-19");
    expect(start.holoceneYear).toBe(11728);
    expect(start.yearLength).toBe(366);
    expect(start.monthName).toBe("Monena");
    expect(start.dayInMonth).toBe(1);
    const end = toHoloceneEarth("2029-03-19");
    expect(end.holoceneYear).toBe(11728);
    expect(end.dayOfYear).toBe(366);
    expect(end.monthName).toBe("Dodena");
    expect(end.dayInMonth).toBe(30);
  });
});

describe("legacy 50-week Colorado Solar Calendar converter", () => {
  it("anchors 2026-03-20 as Day 1, M01 Spring 1, Monday Workday 1", () => {
    const res = toColoradoSolar("2026-03-20");
    expect(res.dayOfYear).toBe(1);
    expect(res.blockCode).toBe("M01");
    expect(res.dayInBlock).toBe(1);
    expect(res.isBreak).toBe(false);
    expect(res.dayOfWeekLabel).toContain("Monday");
  });

  it("places 2026-12-01 accurately at Day 257, M09 Autumn 3, Day 15, Monday", () => {
    const res = toColoradoSolar("2026-12-01");
    expect(res.dayOfYear).toBe(257);
    expect(res.blockCode).toBe("M09");
    expect(res.dayInBlock).toBe(15);
    expect(res.weekInMonth).toBe(3);
    expect(res.dayOfWeekLabel).toContain("Monday");
    expect(res.workStatus).toBe("Workday (4-On)");
  });

  it("marks Cardinal Holiday Breaks outside the 7-day workweek", () => {
    expect(toColoradoSolar("2026-06-19").isBreak).toBe(true);
    expect(toColoradoSolar("2026-12-15").blockCode).toBe("BRK-WIN");
    expect(toColoradoSolar("2027-03-19").dayOfYear).toBe(365);
    expect(toColoradoSolar("2027-03-19").blockCode).toBe("BRK-SPR");
  });
});
