import { describe, expect, it } from "vitest";

import {
  COMPUTE_LADDER,
  QUANTUM_BESIDE,
  SOLAR_SCENARIOS,
  toColoradoSolar,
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

describe("50-week Colorado Solar Calendar converter", () => {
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
