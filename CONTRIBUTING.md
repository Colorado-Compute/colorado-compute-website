# Contributing to Colorado Compute Website

Thank you for helping build the public site for **Colorado Compute**, sister policy organization to **Colorado Startups**.

## Quick Start

```bash
git clone https://github.com/<you>/colorado-compute-website
cd colorado-compute-website/site
npm ci
npm test
npm run dev
```

## Contribution Rules

1. **One change per pull request.** Add or update tests under `site/test/` or `build_notifier/test/` for any code or route change.
2. **Never hand-edit vendored files.** Files tracked in [`VENDORED.json`](VENDORED.json) sync from the doctrine engine via `scripts/export_to_sibling.mjs`.
3. **Never commit secrets or private data.** Use `.dev.vars.example` test keys locally, and CI blocks credentials with `gitleaks`.
4. **Voice hygiene.** No em dashes, no en dashes, no semicolons in prose, and plain readable English.
5. **Licensing.** All original docs and content contributions ship under [CC0 1.0](LICENSE), and code ships under `CC0-1.0 OR 0BSD` ([0BSD](LICENSES/0BSD.txt)).

Report security vulnerabilities privately per [`SECURITY.md`](SECURITY.md).
