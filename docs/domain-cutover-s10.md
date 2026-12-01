# Wave S10: Domain Cutover Runbook (`coloradocompute.org` & `coloradocompute.us`)

*Verified baseline (2026-12-01): WHOIS confirms `coloradocompute.org` (`Domain not found`) and `coloradocompute.us` (`No Data Found`) are unregistered. Live production serves `coloradoai.us` on Cloudflare account ID `b2a91f73db15c3e94d0bbdd0080f6425` (formerly Colorado AI). Do not apply the `site/wrangler.jsonc` route change below until the new domains are active in Cloudflare.*

## Step 1: Owner Actions (Paid Registration & Legal Filing)

1. **Register domains in Cloudflare Registrar** (Account ID `b2a91f73db15c3e94d0bbdd0080f6425`, formerly Colorado AI):
   - `coloradocompute.org` (primary website and public identity)
   - `coloradocompute.us` (secondary redirect and mirror)
2. **Optional account label update:** Rename the Cloudflare account display label (renamed from Colorado AI to Colorado Compute) in Cloudflare Dashboard -> Manage Account -> Configurations.
3. **Colorado Secretary of State DBA filing:** Confirm availability and register trade name **Colorado Compute** under **Colorado AI Action** (501(c)(4), IRS determination pending).

## Step 2: Automated Cutover PR (Once Domains Are Active)

1. **Update `site/wrangler.jsonc` custom domain route:**
   ```jsonc
   "routes": [
     { "pattern": "coloradocompute.org", "custom_domain": true }
   ]
   ```
2. **Configure HTTP 301 Redirect Rules in Cloudflare:**
   - `coloradoai.us/*` -> `https://coloradocompute.org/$1` (301 Permanent Redirect, preserve path and query string so `/election/` and deep links stay intact)
   - `coloradocompute.us/*` -> `https://coloradocompute.org/$1` (301 Permanent Redirect)
3. **Update `/.well-known/security.txt`, Worker emails, and canonical URLs:**
   - Onboard `email.coloradocompute.org` in Cloudflare Email Sending and add `forms@email.coloradocompute.org`, `updates@email.coloradocompute.org`, and `paul@coloradocompute.org` alongside legacy aliases during transition.
   - Update `site/src/lib/site.ts`, `SECURITY.md`, and `.zap` scan target URL to `https://coloradocompute.org`.
4. **Deploy & Verify:** Run `site-tests`, `site-e2e`, `secret-scan`, `sast`, and verify `curl -I https://coloradoai.us/election/` returns `301` to `https://coloradocompute.org/election/`.
