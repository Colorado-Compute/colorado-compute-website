import { describe, expect, it } from "vitest";

import { ALLIANCE_MEMBERS, CHIP_GUILD } from "../../src/lib/alliance_data";
import {
  NAMED_HARMS,
  REFORM_BRIEFS,
  calcHarmPenalty,
  calcSoloLlcStatus,
} from "../../src/lib/policies_data";

describe("Open Weight Alliance & Chip Guild data", () => {
  it("lists the five target Front Range cities plus the State of Colorado", () => {
    expect(ALLIANCE_MEMBERS.map((m) => m.id)).toEqual([
      "fort-collins",
      "boulder",
      "golden",
      "denver",
      "colorado-springs",
      "state-of-colorado",
    ]);
    expect(CHIP_GUILD.length).toBe(4);
  });
});

describe("Open-Source Policies calculators", () => {
  it("keeps the six named harms exact", () => {
    expect(NAMED_HARMS).toHaveLength(6);
  });

  it("computes 5% to 7% AG revenue penalties", () => {
    expect(calcHarmPenalty(1000)).toEqual({
      revenueLabel: "$1B",
      lowLabel: "$50M",
      highLabel: "$70M",
    });
    expect(calcHarmPenalty(100)).toEqual({
      revenueLabel: "$100M",
      lowLabel: "$5M",
      highLabel: "$7M",
    });
  });

  it("models the $15,000 C.R.S. § 13-1-127 threshold accurately", () => {
    expect(calcSoloLlcStatus(15000).currentLaw).toContain("Permitted today");
    expect(calcSoloLlcStatus(25000).currentLaw).toContain("Blocked above $15,000 today");
    expect(REFORM_BRIEFS).toHaveLength(4);
  });
});
