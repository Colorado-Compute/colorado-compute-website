// Types the test-only TEST_MIGRATIONS binding declared in vitest.config.ts.
// The rest of Cloudflare.Env (DB, JOIN_EMAIL, ASSETS, TURNSTILE_SECRET_KEY)
// comes from the generated worker-configuration.d.ts.
declare namespace Cloudflare {
  interface Env {
    TEST_MIGRATIONS: import("cloudflare:test").D1Migration[];
  }
}
