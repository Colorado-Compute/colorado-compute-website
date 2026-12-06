// The AI Power Scorecard, shown at /ai-for-all/. The data is a committed copy of
// data/scorecard.json from the open colorado-compute-ai-scorecard repo, which is
// the single source of truth: every score, sentence and source is changed there
// by pull request, then copied here with `npm run sync:scorecard`. Do not edit
// src/data/ai_scorecard.json by hand. The method is that repo's METHOD.md.
import raw from "../data/ai_scorecard.json";

export const SCORECARD_REPO = "https://github.com/Colorado-Compute/colorado-compute-ai-scorecard";
// Our policy, which the two ticks track: open weights and open training data.
export const POLICY_URL = "https://github.com/Colorado-Compute/colorado-compute-policies/blob/main/policies/open_weight_transparency_mandate.md";

export interface ScoreSource {
  publisher: string;
  title: string;
  date: string;
  url: string;
}

export type ScoreKey = "open" | "private" | "votes" | "serves";
export type TickKey = "weights" | "training_data";
export type Tick = "yes" | "partly" | "no" | null; // null: no model of its own
export type Shape = "circle" | "square" | "triangle" | "diamond";

export interface ScoredCompany {
  id: string;
  name: string;
  color: string;
  kind: string;
  mission: string;
  open: number;
  open_why: string;
  private: number;
  private_why: string;
  votes: number | null; // null: who holds the votes is not public
  votes_why: string;
  serves: number;
  serves_why: string;
  weights: Tick;
  training_data: Tick;
  sources: Record<ScoreKey, ScoreSource[]> & Partial<Record<TickKey, ScoreSource[]>>;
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
  kinds: Record<string, { label: string; shape: Shape }>;
  scores: Record<ScoreKey, ScoreDefinition>;
  ties: { id: string; tie: string }[];
  companies: ScoredCompany[];
}

const data = raw as unknown as Scorecard;

export const SCORES = data.scores;
export const KINDS = data.kinds;
export const COMPANIES = data.companies;
export const TICKS: TickKey[] = ["weights", "training_data"];

// The freedom formula, out of 200: Open plus Private.
export const total = (c: ScoredCompany): number => c.open + c.private;
// Who decides, out of 100: Votes plus Serves. Unknown votes make it unknown.
export const decides = (c: ScoredCompany): number | null => (c.votes == null ? null : c.votes + c.serves);

export interface RankedCompany extends ScoredCompany {
  total: number;
  decides: number | null;
  rank: number | null; // null: unranked, because the score is unknown
}

// Highest first, ties in name order. Tied values share a rank.
function rankBy(list: ScoredCompany[], value: (c: ScoredCompany) => number): RankedCompany[] {
  const sorted = list.slice().sort((a, b) => value(b) - value(a) || a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  return sorted.map((c) => ({ ...c, total: total(c), decides: decides(c), rank: 1 + sorted.filter((o) => value(o) > value(c)).length }));
}

// The freedom formula ranking.
export const RANKED: RankedCompany[] = rankBy(COMPANIES, total);
// The Who decides ranking. Known scores first; unknown ones sort last, by name, with no rank.
export const POWER_RANKED: RankedCompany[] = [
  ...rankBy(COMPANIES.filter((c) => decides(c) != null), (c) => decides(c) ?? 0),
  ...rankBy(COMPANIES.filter((c) => decides(c) == null), () => 0).map((c) => ({ ...c, rank: null })),
];

// Where we stand and where we need to go. Yours: open and private (both 50 or more).
// The goal: the top band of both, as METHOD.md defines it.
const topBand = (k: ScoreKey) => SCORES[k].bands[SCORES[k].bands.length - 1][0];
export const IN_YOURS = COMPANIES.filter((c) => c.open >= 50 && c.private >= 50).length;
export const AT_GOAL = COMPANIES.filter((c) => c.open >= topBand("open") && c.private >= topBand("private")).length;

// Colorado Compute's own ties to scored companies, shown as chips.
export const TIES = data.ties.map((t) => ({ ...t, company: COMPANIES.find((c) => c.id === t.id)! }));

export const bandLabel = ([low, high]: Band): string => (low === high ? String(low) : `${low} to ${high}`);

// "2026-12-05" to "December 5, 2026".
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const [year, month, day] = data.updated.split("-").map(Number);
export const SCORECARD_UPDATED = `${MONTHS[month - 1]} ${day}, ${year}`;
