# Colorado Compute website

**Build the next computers here, for every Coloradan.**

This repo is the public website at [coloradoai.us](https://coloradoai.us) and the small Worker that emails build-failure alerts. It moved here from `colorado-compute-movement` on 2026-10-18, with its full history.

Colorado Compute is the trade name of Colorado AI Action, a 501(c)(4) social welfare organization.

## What lives where

| Repo | Holds |
|---|---|
| **colorado-compute-website** (this one) | `site/` (the Astro site and the form Worker), `build_notifier/` (build-failure emails) |
| colorado-compute-movement | Doctrine (voice, brand, figures), the policy framework, the Pledge register, outreach, the candidate pack, and the single definition of every vendored file here |
| colorado-compute-generators | The Generators install bundles; the `/build/gpus/` poster syncs from it |
| [colorado-compute-ai-scorecard](https://github.com/Colorado-Compute/colorado-compute-ai-scorecard) | The AI Power Scorecard: every score, sentence and source, and `METHOD.md`. `/ai-for-all/` shows a copy (`npm run sync:scorecard`) |

## Work on the site

```bash
cd site
npm ci
npm run dev
```

`site/README.md` covers the stack, the pages, the Worker routes, and the tests. CI runs the full suites on every PR (`site-tests`, `site-e2e`, `build-notifier-tests`), so there is no need to run them all locally.

## Deploys

Cloudflare Workers Builds deploys the Worker `coloradoai-us` from this repo. The build root is `site/`, and only changes under `site/` start a build. A merge to `main` deploys to production. Any other branch uploads a preview version.

## Vendored copies: never edit them

Some files here are read-only copies of files whose single definition lives in `colorado-compute-movement`. `VENDORED.json` lists every one with its hash:

- the voice and brand hooks in `.claude/hooks/`
- `scripts/check_vendored.mjs`
- `site/vendor/movement/` (the brand tokens and the One Tax build constants)
- the brand fonts in `site/src/assets/fonts/`

To change one, edit it in the movement repo, run `node scripts/export_to_sibling.mjs website "<this checkout>"` there, and open a PR here. The `vendored-copies` check blocks a hand edit.

## Syncing from the Generators repo

The GPU poster at `/build/gpus/` is a committed copy of `crusoe/` in `colorado-compute-generators`. When that changes, run:

```bash
npm --prefix site run sync:generators -- "/path/to/Colorado Compute/Generators"
```

## Contributing

Work on a branch and open a pull request against `main`. Paul reviews and merges. Copy follows the voice doctrine in the movement repo (`01_doctrine/writing_guide.md`), and every figure traces to `01_doctrine/policy_gotchas.md` there.
