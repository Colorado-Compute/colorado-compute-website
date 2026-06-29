// TURNSTILE_SECRET_KEY is a Worker secret (set with `wrangler secret put`,
// see the note in wrangler.jsonc), so it is deliberately never declared as a
// var. Because `wrangler types` only sees wrangler.jsonc bindings, it does not
// emit the secret into the generated worker-configuration.d.ts. Declaration-
// merge it onto the global Env here so the Worker can read it type-safely.
// Editing worker-configuration.d.ts directly would be lost on the next
// `wrangler types`; this sidecar file survives regeneration.
//
// No import/export, so this stays a global ambient script and merges with the
// generated `interface Env`. Keep the key name in sync with the secret.
interface Env {
  TURNSTILE_SECRET_KEY: string;
  // Bearer token guarding POST /api/campaign/send (set with
  // `wrangler secret put CAMPAIGN_ADMIN_TOKEN`). A secret, never a var, so it is
  // declaration-merged here like TURNSTILE_SECRET_KEY rather than emitted by
  // `wrangler types`.
  CAMPAIGN_ADMIN_TOKEN: string;
  // Resend API key for the bulk subscriber campaign transport (lib/resend.ts),
  // set with `wrangler secret put RESEND_API_KEY`. A secret, never a var, so it
  // is declaration-merged here. The form-notification path stays on the
  // Cloudflare JOIN_EMAIL binding and does not use this.
  RESEND_API_KEY: string;
  // Kill-switch for the hands-off launch-send cron (scheduled() in index.ts).
  // Unset normally; set to "1" with `wrangler secret put LAUNCH_PAUSED` to halt
  // the send within a minute without a redeploy (clear it to resume; the ledger
  // prevents double-sends). Optional, so a missing secret reads as not-paused.
  LAUNCH_PAUSED?: string;
  // Svix signing secret for the Resend webhook (POST /api/resend-webhook), set
  // with `wrangler secret put RESEND_WEBHOOK_SECRET` to the value Resend shows
  // when the webhook endpoint is created (a `whsec_...` string). A secret, never
  // a var, so it is declaration-merged here. Optional: when unset, the webhook
  // handler rejects every request (fails closed), so it is harmless until set.
  RESEND_WEBHOOK_SECRET?: string;
  // Cloudflare Access config for the dashboard endpoints (verified in
  // lib/access-jwt.ts). ACCESS_TEAM_DOMAIN is the bare team host
  // ("<team>.cloudflareaccess.com", no scheme); ACCESS_AUD is the Access
  // application's AUD tag. Set both with `wrangler secret put` once the Access
  // app is created. Optional: when either is unset, the stats endpoint fails
  // closed (401), so this is harmless until set.
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
}
