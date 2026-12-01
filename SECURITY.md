# Security policy: Colorado Compute website

## Reporting a vulnerability

Email **paul@coloradocompute.org** with what you found, how to reproduce it, and what it affects. Do not open a public issue or pull request for a vulnerability.

## What this repo runs

- The public site at `coloradocompute.org` (`coloradoai.us` 301 redirect) and its form Worker (`site/`), deployed by Cloudflare Workers Builds.
- The build-failure notifier Worker (`build_notifier/`), deployed by hand.

## Controls in this repo

- `secret-scan`: gitleaks over the full history (`.gitleaks.toml` allowlists only Cloudflare's published Turnstile TEST keys and named test fixtures).
- `sast`: semgrep, with a blocking gate on this repo's own rules (`.semgrep/colorado-compute.yml`, for example parameterized D1 queries).
- `npm-audit` and `sbom`: dependency advisories and a CycloneDX bill of materials for both npm projects.
- `zap-dast`: a scheduled OWASP ZAP baseline scan of the live site. It authenticates past the Cloudflare WAF with the `ZAP_SCAN_HEADER_VALUE` secret, which must equal the value in the matching Cloudflare WAF Skip rule. Rotate both together.
- `vendored-copies`: blocks hand edits to files copied from `colorado-compute-movement`.
- Dependabot for both npm projects and the workflow actions; every action is pinned to a full commit SHA.

## Full record

The security audits, the posture reviews, the WAF and header design, and the ZAP secret runbook are kept in `colorado-compute-movement` (`SECURITY.md` and `00_project_system/reference/security_*`). They moved with the site's history on 2026-10-18 and still describe this code.
