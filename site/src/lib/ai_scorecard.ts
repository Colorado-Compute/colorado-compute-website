// The AI Power Scorecard, shown at /ai-for-all/. The data is a committed copy of
// data/scorecard.json from the open colorado-compute-ai-scorecard repo, which is
// the single source of truth: every score, sentence and source is changed there
// by pull request, then copied here with `npm run sync:scorecard`. Do not edit
// src/data/ai_scorecard.json by hand.
import raw from "../data/ai_scorecard.json";

export const SCORECARD_REPO = "https://github.com/Colorado-Compute/colorado-compute-ai-scorecard";

export interface ScoreSource {
  publisher: string;
  title: string;
  date: string;
  url: string;
}

export type ScoreKey = "open" | "private" | "shared_power";

export interface ScoredCompany {
  id: string;
  name: string;
  color: string;
  open: number;
  private: number;
  shared_power: number;
  mission: string;
  open_why: string;
  private_why: string;
  shared_power_why: string;
  sources: Record<ScoreKey, ScoreSource[]>;
}

export type Band = [low: number, high: number, meaning: string];

export interface ScoreDefinition {
  label: string;
  question: string;
  low: string;
  high: string;
  bands: Band[];
}

interface Scorecard {
  updated: string;
  scores: Record<ScoreKey, ScoreDefinition>;
  companies: ScoredCompany[];
}

const data = raw as unknown as Scorecard;

export const SCORES = data.scores;
export const COMPANIES = data.companies;

// AI for all, out of 200, adds the two access scores. Who decides is ranked on
// its own and is never added in. Same rule as the repo.
export const total = (c: ScoredCompany): number => c.open + c.private;

export interface RankedCompany extends ScoredCompany {
  total: number;
  rank: number;
}

// Highest first, ties in name order. Tied values share a rank.
function rankBy(value: (c: ScoredCompany) => number): RankedCompany[] {
  const sorted = COMPANIES.slice().sort((a, b) => value(b) - value(a) || a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  return sorted.map((c) => ({ ...c, total: total(c), rank: 1 + sorted.filter((o) => value(o) > value(c)).length }));
}

// The AI for all ranking: Open plus Private.
export const RANKED: RankedCompany[] = rankBy(total);
// The Who decides ranking: that one score alone. `rank` here is the rank on Who decides.
export const POWER_RANKED: RankedCompany[] = rankBy((c) => c.shared_power);

export const bandLabel = ([low, high]: Band): string => (low === high ? String(low) : `${low} to ${high}`);

// The Who decides ladder: one rung per band, most shared power at the top.
export interface Rung {
  level: number;
  range: string;
  meaning: string;
  companies: RankedCompany[];
}
export const LADDER: Rung[] = SCORES.shared_power.bands
  .map((band, i) => ({ band, level: i + 1 }))
  .reverse()
  .map(({ band, level }) => ({
    level,
    range: bandLabel(band),
    meaning: band[2],
    companies: POWER_RANKED.filter((c) => c.shared_power >= band[0] && c.shared_power <= band[1]),
  }));

// "2026-12-05" to "December 5, 2026".
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const [year, month, day] = data.updated.split("-").map(Number);
export const SCORECARD_UPDATED = `${MONTHS[month - 1]} ${day}, ${year}`;
