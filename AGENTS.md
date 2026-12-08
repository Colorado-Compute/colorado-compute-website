# AGENTS.md: working in the Colorado Compute website repo

For any agent or contributor working outside Claude Code (a GitHub cloud agent, a web edit, a plain-git PR). The `.claude/` hooks do not run for you, so the rules are stated here. The full project rules live in `colorado-compute-movement` (`AGENTS.md` and `CLAUDE.md` there); if they disagree with this file, they win.

## What you can change here

- `site/` and `build_notifier/`: yes, through a pull request against `main`.
- Anything listed in `VENDORED.json` (the hooks in `.claude/hooks/`, `scripts/check_vendored.mjs`, `site/vendor/movement/`, the fonts in `site/src/assets/fonts/`): **no.** Those are copies. The `vendored-copies` check fails a PR that edits one. Ask for the change in the movement repo instead.

## Writing rules for any copy

- No em dashes. Use commas, semicolons, periods, or parentheses.
- No two-fragment closers ("Stand with us. [X]."). Every punchline is a complete sentence.
- Every figure traces to `01_doctrine/policy_gotchas.md` in the movement repo. Do not invent statute language, case citations, or quotes.
- Lead with what Coloradans get, not with data centers.
- Legal notices keep the legal name: "Colorado Compute is the trade name of Colorado AI Action, a 501(c)(4) social welfare organization."

## Checks on every PR

`site-tests`, `site-e2e`, `build-notifier-tests`, `secret-scan`, `sast`, `voice-check` (advisory), and `vendored-copies`. A merge to `main` that touches `site/` deploys the site to production, so Paul reviews and merges every PR.

## Checking the live site

The site's firewall refuses non-browser clients. On 2026-11-12, `curl https://coloradoai.us/` returned HTTP 403 while the same page loaded normally in Chrome a minute later. After a merge that deploys, confirm the live page in a real browser and read its title or text. A 403 from `curl` does not mean the site is down. Never change the User-Agent to get past the firewall.

## Security

Never commit secrets. Report a vulnerability as described in `SECURITY.md`, not in an issue.
