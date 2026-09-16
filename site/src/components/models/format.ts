// Shared helpers for the /build/models/ components. The page resolves each
// model's logo path at build time (logoSrc(), the /partners/ pattern) and hands
// the components this view type, so a missing file falls back to the tile.
import type { DemoModel } from "../../lib/models";

export type DemoModelView = DemoModel & {
  /** Web path to the logo when the file exists under public/, else null. */
  src: string | null;
};

/** "48" or "35.7": integers stay whole, everything else keeps one decimal. */
export const gb = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** The maker name as the longitude line labels it (two names shortened to fit). */
export function shortMaker(m: DemoModel): string {
  if (m.maker === "Black Forest Labs") return "Black Forest";
  if (m.maker === "CircleStone Labs") return "CircleStone";
  return m.maker;
}
