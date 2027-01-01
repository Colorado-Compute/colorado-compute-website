import { describe, expect, it } from "vitest";

import {
  COMPUTE_LADDER,
  QUANTUM_BESIDE,
  SOLAR_SCENARIOS,
  computeMatrixData,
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

describe("Holocene Earth Calendar v2 converter (Pure Kepler Wave, Global UTC)", () => {
  it("anchors 2026-03-20 as Monena 1, 11726 (Seed 1)", () => {
    const res = toHoloceneEarth("2026-03-20");
    expect(res.holoceneYear).toBe(11726);
    expect(res.dayOfYear).toBe(1);
    expect(res.monthName).toBe("Monena");
    expect(res.monthLength).toBe(30);
    expect(res.dayInMonth).toBe(1);
    expect(res.quarterName).toBe("Q1 Northward");
    expect(res.lunarDayLabel).toBe("Seed 1");
    expect(res.isCardinal).toBe(true);
  });

  it("maps Pure Kepler Wave quarters, Aphelion Tetrena 32, and Perihelion Decena 29", () => {
    const prevEnd = toHoloceneEarth("2026-03-19");
    expect(prevEnd.formattedFull).toBe("New, Dodena 30, 11725");
    expect(prevEnd.monthLength).toBe(30);

    const ns = toHoloceneEarth("2026-06-20");
    expect(ns.monthName).toBe("Tetrena");
    expect(ns.monthLength).toBe(32);
    expect(ns.dayInMonth).toBe(1);
    expect(ns.lunarDayLabel).toBe("Seed 5");

    const t32 = toHoloceneEarth("2026-07-21");
    expect(t32.monthName).toBe("Tetrena");
    expect(t32.dayInMonth).toBe(32);
    expect(t32.lunarDayLabel).toBe("First");

    const se = toHoloceneEarth("2026-09-22");
    expect(se.monthName).toBe("Heptena");
    expect(se.dayInMonth).toBe(1);
    expect(se.lunarDayLabel).toBe("Glow 4");

    const ss = toHoloceneEarth("2026-12-21");
    expect(ss.monthName).toBe("Decena");
    expect(ss.monthLength).toBe(29);
    expect(ss.dayInMonth).toBe(1);
    expect(ss.lunarDayLabel).toBe("Glow 4");
  });

  it("maps 2026-12-31 accurately to Still 1, Decena 11, 11726", () => {
    const res = toHoloceneEarth("2026-12-31");
    expect(res.dayOfYear).toBe(287);
    expect(res.monthName).toBe("Decena");
    expect(res.dayInMonth).toBe(11);
    expect(res.lunarDayLabel).toBe("Still 1");
    expect(res.formattedFull).toBe("Still 1, Decena 11, 11726");
  });

  it("handles UTC leap year 2027 (11727) with 366 days, Monena 31, and Dodena 30", () => {
    const start = toHoloceneEarth("2027-03-20");
    expect(start.holoceneYear).toBe(11727);
    expect(start.yearLength).toBe(366);
    expect(start.monthName).toBe("Monena");
    expect(start.monthLength).toBe(31);
    expect(start.dayInMonth).toBe(1);
    expect(start.lunarDayLabel).toBe("Glow 5");

    const leapDay = toHoloceneEarth("2027-04-19");
    expect(leapDay.monthName).toBe("Monena");
    expect(leapDay.dayInMonth).toBe(31);
    expect(leapDay.dayOfYear).toBe(31);

    const end = toHoloceneEarth("2028-03-19");
    expect(end.holoceneYear).toBe(11727);
    expect(end.dayOfYear).toBe(366);
    expect(end.monthName).toBe("Dodena");
    expect(end.monthLength).toBe(30);
    expect(end.dayInMonth).toBe(30);
    expect(end.lunarDayLabel).toBe("Still 2");
  });

  it("computes verified 12x32 physical matrix for Holocene 11726, Null Island, and Roman 2027", () => {
    const hec = computeMatrixData("holocene", "boulder");
    expect(hec.rows).toHaveLength(12);
    expect(hec.rows[3].days).toBe(32);
    expect(hec.rows[9].days).toBe(29);
    expect(hec.brightEveCount).toBe(62);
    expect(hec.geoPeakCount).toBeGreaterThan(100);
    const aug28 = hec.rows[5].cells.find((c) => c.iso === "2026-08-28");
    expect(aug28?.milestone).toContain("93%");

    const nullIs = computeMatrixData("holocene", "null");
    expect(nullIs.subtitle).toContain("Station 13010 Soul");
    expect(nullIs.rows[0].cells[0].dayLenHours).toBeCloseTo(12.11, 1);

    const rec = computeMatrixData("roman", "boulder");
    expect(rec.title).toContain("2027");
    expect(rec.rows.reduce((s, r) => s + r.days, 0)).toBe(365);
    const aug2 = rec.rows[7].cells.find((c) => c.iso === "2027-08-02");
    expect(aug2?.milestone).toContain("Total Solar Eclipse");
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
