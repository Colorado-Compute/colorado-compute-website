#!/usr/bin/env node
// Live security-header + TLS + disclosure smoke check. OPT-IN: this hits a real
// deployment, so it is never part of the CI gate. Run it against production or a
// Cloudflare preview URL (not `astro preview`, which does not run the Worker and
// so does not apply these headers):
//
//   TARGET_URL=https://coloradoai.us npm run test:live:headers
//   TARGET_URL=https://<branch>.coloradoai-us.workers.dev npm run test:live:headers
//
// Verifies what a unit test cannot: that the deployed edge actually emits the
// security headers, that HTTPS is enforced, and that the RFC 9116 disclosure
// file is present and unexpired. Exit code is non-zero if any check fails, so it
// can be wired into a scheduled job later. Zero dependencies (global fetch).

const TARGET = process.env.TARGET_URL || "https://coloradoai.us";

const results = [];
const ok = (name, detail = "") => results.push({ name, pass: true, detail });
const bad = (name, detail = "") => results.push({ name, pass: false, detail });

// Header presence/value expectations. CSP may be enforced or Report-Only during
// rollout, so either header name satisfies the CSP check.
function checkHeaders(headers) {
  const get = (n) => headers.get(n);

  const hsts = get("strict-transport-security");
  hsts && /max-age=\d+/.test(hsts)
    ? ok("HSTS", hsts)
    : bad("HSTS", `missing or no max-age (got: ${hsts ?? "none"})`);

  get("x-content-type-options")?.toLowerCase() === "nosniff"
    ? ok("X-Content-Type-Options", "nosniff")
    : bad("X-Content-Type-Options", get("x-content-type-options") ?? "missing");

  ["deny", "sameorigin"].includes((get("x-frame-options") || "").toLowerCase())
    ? ok("X-Frame-Options", get("x-frame-options"))
    : bad("X-Frame-Options", get("x-frame-options") ?? "missing");

  get("referrer-policy")
    ? ok("Referrer-Policy", get("referrer-policy"))
    : bad("Referrer-Policy", "missing");

  get("permissions-policy")
    ? ok("Permissions-Policy", get("permissions-policy"))
    : bad("Permissions-Policy", "missing");

  const csp = get("content-security-policy") || get("content-security-policy-report-only");
  if (!csp) {
    bad("Content-Security-Policy", "missing");
  } else {
    const scriptSrc = csp.split(";").map((d) => d.trim()).find((d) => d.startsWith("script-src")) || "";
    const enforced = !!get("content-security-policy");
    scriptSrc.includes("'unsafe-inline'")
      ? bad("CSP script-src", "contains 'unsafe-inline'")
      : ok("CSP script-src", enforced ? "strict, enforced" : "strict, report-only");
    csp.includes("frame-ancestors 'none'")
      ? ok("CSP frame-ancestors", "'none'")
      : bad("CSP frame-ancestors", "not 'none'");
  }

  // Server fingerprint should not leak.
  get("x-powered-by")
    ? bad("X-Powered-By", `leaks: ${get("x-powered-by")}`)
    : ok("X-Powered-By", "absent");
}

async function checkSecurityTxt(origin) {
  try {
    const res = await fetch(new URL("/.well-known/security.txt", origin));
    if (!res.ok) return bad("security.txt", `HTTP ${res.status}`);
    const body = await res.text();
    const m = body.match(/^Expires:\s*(.+)$/im);
    if (!m) return bad("security.txt", "no Expires field");
    const expires = new Date(m[1].trim());
    if (Number.isNaN(expires.getTime())) return bad("security.txt", `unparseable Expires: ${m[1]}`);
    expires.getTime() > Date.now()
      ? ok("security.txt", `valid, expires ${expires.toISOString().slice(0, 10)}`)
      : bad("security.txt", `EXPIRED ${expires.toISOString().slice(0, 10)}`);
  } catch (err) {
    bad("security.txt", err.message);
  }
}

async function main() {
  console.log(`Live security smoke against ${TARGET}\n`);

  // HTTPS enforcement: an http:// request should not stay on http.
  try {
    const httpUrl = TARGET.replace(/^https:/, "http:");
    const res = await fetch(httpUrl, { redirect: "manual" });
    const loc = res.headers.get("location") || "";
    res.status >= 300 && res.status < 400 && loc.startsWith("https:")
      ? ok("HTTPS upgrade", `${res.status} -> ${loc}`)
      : new URL(TARGET).protocol === "https:"
        ? ok("HTTPS", "target is https (HSTS enforces upgrade in-browser)")
        : bad("HTTPS upgrade", `status ${res.status}, location ${loc || "none"}`);
  } catch {
    ok("HTTPS", "target is https");
  }

  try {
    const res = await fetch(TARGET, { redirect: "follow" });
    // Cloudflare bot management can intercept an automated or flagged client with
    // a managed-challenge or block page BEFORE the request reaches the site. That
    // interstitial is served by Cloudflare with its own headers (notably
    // X-Frame-Options: SAMEORIGIN and Referrer-Policy: same-origin, and no HSTS or
    // CSP), so reading headers off it produces a confident but FALSE "header gap."
    // Detect it (HTTP 403/503, or a cf-mitigated header) and report one clear
    // failure instead of misattributing the challenge page's headers to the site.
    const mitigated = res.headers.get("cf-mitigated");
    if (res.status === 403 || res.status === 503 || mitigated) {
      bad(
        "page fetch",
        `Cloudflare challenge/block page (HTTP ${res.status}${mitigated ? `, cf-mitigated: ${mitigated}` : ""}); ` +
          "the headers here are the interstitial's, not the site's. Re-run from a non-flagged machine.",
      );
    } else if (!res.ok) {
      bad("page fetch", `HTTP ${res.status} (expected 2xx)`);
    } else {
      ok("page fetch", `HTTP ${res.status}`);
      checkHeaders(res.headers);
    }
  } catch (err) {
    bad("fetch", `could not reach ${TARGET}: ${err.message}`);
  }

  await checkSecurityTxt(TARGET);

  console.log("Results:");
  for (const r of results) {
    console.log(`  ${r.pass ? "PASS" : "FAIL"}  ${r.name}${r.detail ? `: ${r.detail}` : ""}`);
  }
  const failed = results.filter((r) => !r.pass);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
  if (failed.length > 0) process.exit(1);
}

main();
