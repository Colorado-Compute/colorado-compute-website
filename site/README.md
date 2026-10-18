# Colorado Compute public website

The source for coloradoai.us: an Astro 7 fully static site plus the `/api/join` Cloudflare Worker, deployed via Cloudflare Workers static assets (Workers Builds, root directory `site/`, build watch paths `site/*`).

Built as Task #79 (2026-06-10). The candidate scorecard shipped as Task #80 and moved to the general election as Website #18 (2026-09-20); the news feed is still open.

## Deploys

Workers Builds is connected (2026-06-10): every merge to `main` builds and deploys automatically. The build environment carries two required variables, `NODE_VERSION=26` and `PUBLIC_TURNSTILE_SITE_KEY` (the production Turnstile sitekey). If `PUBLIC_TURNSTILE_SITE_KEY` is ever removed from the Workers Builds settings, the form silently falls back to Cloudflare's "for testing only" widget. The Worker-side `TURNSTILE_SECRET_KEY` is a Worker secret and survives deploys; sitekey and secret must always come from the same Turnstile widget.

## How it fits the repo

- Brand colors, spacing, and radii are generated into `src/styles/tokens.css` by `scripts/sync-brand.mjs` (runs on every dev/build) from `vendor/movement/brand_tokens.yaml`, a read-only copy of `01_doctrine/brand_tokens.yaml` in colorado-compute-movement. The brand TTFs in `src/assets/fonts/` are copies too (see `../VENDORED.json`). The movement doctrine folder is the source of truth; re-export from there, never edit the copies.
- The design follows the candidate Brief JSX (`04_deliverables/candidate_pack/colorado_compute_brief.jsx` in colorado-compute-movement) and the Movement document. Change those first, then port here.
- The ten commitments (`src/lib/scorecard.ts`) and the pillar texts (`src/lib/pillars.ts`) are verbatim from the Brief.
- Page copy follows the voice doctrine (`01_doctrine/writing_guide.md` in colorado-compute-movement); every figure traces to `01_doctrine/policy_gotchas.md` there.

## Commands

Requires Node 26 (`.nvmrc`, pinned 26.10.0; install via fnm or any manager that reads `.nvmrc`).

| Command | What it does |
|---|---|
| `npm install` | Install dependencies |
| `npm run setup:https` | One-time: mint local TLS certs (mkcert) so dev servers run over HTTPS |
| `npm run dev` | Astro dev server (pages only; the form Worker needs wrangler) |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Build, then `wrangler dev` at `https://localhost:8788`: the full site plus the live `/api/join` Worker |
| `npm test` | The fast core suite: unit + Worker integration (seconds, no build) |
| `npm run test:full` | What CI runs: `astro check` + unit + Worker + content/a11y |
| `npm run test:e2e` | Playwright browser tests (run `npx playwright install chromium` once first) |
| `npm run preview:dist` | Serve the existing `dist/` at `http://127.0.0.1:4321` (what the E2E suite uses) |

Both dev servers serve HTTPS automatically when `.certs/` exists (Safari's HTTPS-Only mode blocks plain-http localhost) and fall back to HTTP otherwise. Local form testing uses the committed Turnstile test keys (`.env.example`, `.dev.vars.example`); local email sends are simulated by wrangler, not delivered.

## Testing

A full pyramid, weighted toward the Worker (where the real logic lives) and the built output. Every layer runs both locally and in CI.

| Layer | Where | What it covers |
|---|---|---|
| Unit (`test/unit/`) | Vitest, node | The pure validators in `worker/lib/validate.ts` and the `SCORECARD` invariants |
| Worker integration (`test/worker/`) | Vitest + `@cloudflare/vitest-pool-workers` (workerd) | `/api/join`, `/api/contact`, `/api/press`: validation, redirects/`?error=`, the D1 insert, email (captured by Miniflare), honeypot, submit-speed gate, Turnstile (mocked with MSW) |
| Content/build + a11y (`test/dom/`) | Vitest, jsdom, over `dist/` | SEO/structural contract, rendered-text voice/brand rules, internal links, the sitemap/noindex invariant, on-palette tokens, axe-core structural checks, the scorecard `localStorage` script |
| E2E + deep a11y (`e2e/`) | Playwright, real Chromium | Scorecard carry-over across pages, `?error=` rendering, the 404, and axe-core with color-contrast (the rule jsdom can't run) |

- **CI** (`.github/workflows/site-tests.yml`) runs two jobs on every PR, each a required check on `main`: `site-tests` runs `npm run test:full`, and `site-e2e` runs `npm run test:e2e` after installing Chromium. Both do their real work only when the PR touches `site/`; otherwise they pass in seconds, so a docs-only PR is never blocked waiting on a check that cannot run.
- **E2E** runs against the built static site served by `scripts/serve-dist.mjs`, a foreground static server over `dist/`. It never submits the forms, so it needs no Turnstile, D1, or email. After `npx playwright install chromium`, run `npm run test:e2e`.
- The E2E layer was local-only until 2026-09-21 and rotted unnoticed: `astro preview`, which used to serve it, now detaches into the background when it detects an AI agent, which breaks Playwright's foreground `webServer` contract. `site-e2e` exists so that cannot happen silently again.
- Tooling is verified-current as of the testing-suite PRs (#37, #39, #40); see those for the rationale behind each choice.

## The candidate scorecard

The general-election candidate scorecard lives at `/election/` (Website #18, live and indexed since 2026-09-20), backed by `src/lib/scorecard_results_general.ts` (the eleven certified races, the major-party nominees plus any candidate Paul adds by name; a race renders its pledge matrix only once every listed candidate is verified, and shows "responses coming soon" until then). It is gated by `GENERAL_LIVE` in `src/lib/site.ts`: when true, the footer "Candidate scorecard" link and the home banner point to it, and `GENERAL_IN_NAV` adds the highlighted "Candidates" nav link through Election Day. The June 30, 2026 primary scorecard stays at `/primary/` as the frozen record (gated by `PRIMARY_LIVE`, data in `src/lib/scorecard_results.ts`). The `/tracker/` and `/candidates/` aliases redirect to `/election/`.
