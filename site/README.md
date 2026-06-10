# Colorado AI public website

The source for coloradoai.us: an Astro 6 fully static site plus the `/api/join` Cloudflare Worker, deployed via Cloudflare Workers static assets (Workers Builds, root directory `site/`, build watch paths `site/*`).

Built as Task #79 (2026-06-10). The candidate tracker and news feed land in Task #80.

## How it fits the repo

- Brand colors, spacing, and radii are generated from `../01_doctrine/brand_tokens.yaml` by `scripts/sync-brand.mjs` (runs on every dev/build); the script also vendors the brand TTFs into `src/assets/fonts/`. The doctrine folder is the source of truth.
- The design follows the candidate Brief JSX (`../04_deliverables/candidate_pack/colorado_ai_brief.jsx`) and the Movement document. Change those first, then port here.
- The ten commitments (`src/lib/scorecard.ts`) and the pillar texts (`src/lib/pillars.ts`) are verbatim from the Brief.
- Page copy follows the voice doctrine (`../01_doctrine/writing_guide.md`); every figure traces to `../01_doctrine/policy_gotchas.md`.

## Commands

Requires Node 22 (`.nvmrc`).

| Command | What it does |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Astro dev server (pages only; the form Worker needs wrangler) |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Build, then `wrangler dev`: the full site plus the live `/api/join` Worker |

Local form testing uses the committed Turnstile test keys (`.env.example`, `.dev.vars.example`); local email sends are simulated by wrangler, not delivered.

## The tracker gate

`/tracker/` exists but is linked from nowhere and noindexed until the election-law compliance read clears. Flip `TRACKER_LIVE` in `src/lib/site.ts` to add it to the nav (Task #80).
