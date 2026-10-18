## What this changes

<!-- One or two sentences describing the change and why. -->

## Voice doctrine checklist

- [ ] No em dashes anywhere in the changed text
- [ ] No "Stand with us. [X]." style two-fragment closers (every closer is a complete sentence; the motto "Build the next computers here, for every Coloradan." is itself a complete sentence)
- [ ] Harm passages include all four layers: named victim, pattern of conduct, industry accountability, tractable solution
- [ ] Accountability framing is structural and evidence-based, not partisan or personal
- [ ] No invented statute language, case citations, or quotes
- [ ] Run `/colorado-compute-voice-check` on any public-facing content before submitting

## Icon system checklist (only if the PR touches icons)

- [ ] Every icon imported or embedded resolves to a sanctioned `set:name` in `01_doctrine/icons.json` (in colorado-compute-movement) (Lucide baseline + Phosphor / MDI curated picks; no Heroicons, Font Awesome, react-icons, emoji)
- [ ] Every literal `size={N}` prop is in the sanctioned scale: 14, 16, 18, 22, 24, 32, 48, 64
- [ ] Icon density matches the surface rule in `01_doctrine/icons_for_claude.md` (in colorado-compute-movement) (candidate Brief max 2 / page; standalone infographic max 1 / card title; LinkedIn max 1; slide content max 1)
- [ ] Any new icon added to `icons.json` carries an MIT, ISC, or Apache 2.0 license (per `doctrine.license_posture`)
- [ ] No icons on candidate-pack pillar cards or asks lists (the eyebrow does navigation; the Unicode `✓` is the asks bullet)

## Security checklist (only if the PR touches `site/`, workflows, or dependencies)

- [ ] No secrets, API keys, or tokens in tracked files (the example env files carry only the documented Cloudflare TEST keys); the `secret-scan` check is green
- [ ] D1 queries use parameterized `.prepare(...).bind(...)`, never string-built SQL; the `sast` check is green
- [ ] Untrusted or model-generated content is rendered as text (`textContent`), never an HTML sink
- [ ] New endpoints, headers, rate limits, or chat-prompt changes have a matching `*.security.test.ts`, and `npm run test:security` passes
- [ ] Any new GitHub Action is pinned to a full commit SHA, not a floating tag
