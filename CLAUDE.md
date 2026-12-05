# Colorado Compute website · Project instructions

*Router file for the website repo (split out of `colorado-compute-movement` on 2026-10-18). Project-wide rules, doctrine and decisions live in the movement repo. If this file and the movement repo's root `CLAUDE.md` disagree, the movement file wins; update this one in the same session.*

## What this repo is

- `site/`: the public site at coloradoai.us (Astro static site plus the form Worker; routes `/api/join`, `/api/contact`, `/api/press`, the chat assistant, the campaign endpoints). Start with `site/README.md`.
- `build_notifier/`: the Worker that emails build-failure alerts for `coloradoai-us`. Deployed by hand. See `build_notifier/README.md`.
- Synced copy: `site/src/data/ai_scorecard.json`, the AI Power Scorecard at `/ai-for-all/`. Its home is the public repo `Colorado-Compute/colorado-compute-ai-scorecard`. Change scores there by PR, then run `npm run sync:scorecard` in `site/`. **Never edit the copy here.**
- Vendored copies (`VENDORED.json`): the hooks, `scripts/check_vendored.mjs`, `site/vendor/movement/`, and the fonts in `site/src/assets/fonts/`. **Never edit them here.** Change them in the movement repo and re-export with its `scripts/export_to_sibling.mjs`.

## Doctrine lives in the movement repo

Keep the movement checkout next to this one (the usual folder is `Movement`), and add it to the session as a working directory when copy or facts are involved. Read there before writing:

| Before doing X | Read Y in colorado-compute-movement |
|---|---|
| Writing any page copy | `01_doctrine/writing_guide.md` or `01_doctrine/cheat_card.md` |
| Citing a number, case, or date | `01_doctrine/policy_gotchas.md` |
| Touching the Pledges or the scorecard | `02_framework/pledges.md` (the single source of truth; `site/src/lib/scorecard.ts` syncs from it) |
| Visual design, colors, fonts, icons | `01_doctrine/brand_application_kit.md`, `01_doctrine/font_guide.md`, `01_doctrine/icons_for_claude.md` |
| Navigation and footer links | `01_doctrine/website_ia_guide.md` |
| The stack and hosting | `00_project_system/reference/website_stack_recommendation.md` (decided; do not re-litigate) |
| Ask Colorado Compute, the front-page assistant | `00_project_system/reference/chat_assistant_update_guide.md` (grounding lives in `site/worker/lib/knowledge.ts` here) |
| The general-election scorecard | `00_project_system/reference/general_election_plan_2026-09-20.md` |
| The name and motto | `00_project_system/reference/colorado_compute_rename_spec.md` |

## Non-negotiable rules (restated from the movement repo, which wins)

- **No em dashes. Ever.** Use commas, semicolons, periods, or parentheses.
- **No two-fragment closers** like "Stand with us. [X]." Every punchline is a complete sentence. The motto "Build the next computers here, for every Coloradan." is one.
- **Search before answering** about Colorado AI law, bills, rulemaking, or who said what.
- **Do not invent** statute language, case citations, or quotes.
- **No paid third-party tools.** Free plans only.
- Legal notices keep the legal name: "Colorado Compute is the trade name of Colorado AI Action, a 501(c)(4) social welfare organization."

## Hooks

`.claude/settings.json` wires the same hooks the movement repo runs (the vendored copies): a blocking check for em dashes and off-palette colors, then advisory voice, brand, readability, meaning, mission, ask, and reminder checks on every edit. The readability linter they call is `site/scripts/check-readability.mjs`, whose single definition is here.

## Git

Branch and open a PR against `main`; Paul merges. Never push to `main`, never force-push. A merge to `main` that touches `site/` deploys to production.
