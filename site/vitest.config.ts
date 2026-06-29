import { mkdirSync } from "node:fs";
import path from "node:path";

import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-pool-workers";
import { defineConfig } from "vitest/config";

// Two projects in one config:
//   - "worker": integration tests that run INSIDE workerd via the Cloudflare
//     pool, so cloudflare:email resolves, the JOIN_EMAIL send binding and D1
//     are real (in-memory), and the Worker's outbound Turnstile fetch can be
//     mocked. Bindings come from wrangler.jsonc.
//   - "unit": pure-function tests in plain Node. Fast, no workerd.
// `npm test` runs both (it does not need a build); the content/a11y "dom"
// project arrives in a later PR.
export default defineConfig(async () => {
  // The Worker's wrangler.jsonc declares an `assets` binding at ./dist. When
  // tests run without a prior `npm run build`, Miniflare still needs that
  // directory to exist, so ensure an empty one. Real builds overwrite it and
  // dist is gitignored, so this is harmless.
  mkdirSync(path.join(__dirname, "dist"), { recursive: true });

  // Read the D1 schema once; the worker project applies it per test file via a
  // test-only TEST_MIGRATIONS binding (see test/worker/apply-migrations.ts).
  const migrations = await readD1Migrations(path.join(__dirname, "migrations"));

  return {
    test: {
      projects: [
        {
          plugins: [
            cloudflareTest({
              // The wrangler `ai` binding is remote-only (Workers AI has no local
              // emulator). Left on, the pool opens a remote proxy session at
              // startup, which needs Cloudflare creds and so breaks CI. We never
              // need real inference in tests: the chat tests inject their own mock
              // AI per request (test/worker/chat.test.ts), so disabling remote
              // bindings keeps the whole worker suite hermetic and offline.
              remoteBindings: false,
              wrangler: { configPath: "./wrangler.jsonc" },
              miniflare: {
                bindings: {
                  TEST_MIGRATIONS: migrations,
                  // Turnstile siteverify is mocked in tests (test/worker/msw.ts),
                  // so the secret value is arbitrary; it just must be present.
                  TURNSTILE_SECRET_KEY: "test-secret",
                  // Bearer token the campaign-send tests authenticate with.
                  CAMPAIGN_ADMIN_TOKEN: "test-admin-token",
                  // Resend transport key; the campaign tests mock the Resend
                  // POST via MSW, so the value just needs to be present.
                  RESEND_API_KEY: "test-resend-key",
                  // Svix signing secret for the resend-webhook tests. Base64 of
                  // "testsecret" with the whsec_ prefix; the tests sign payloads
                  // with the same decoded key.
                  RESEND_WEBHOOK_SECRET: "whsec_dGVzdHNlY3JldA==",
                  // Cloudflare Access config for the campaign-stats tests. The
                  // JWKS at this team domain is mocked via MSW; ACCESS_AUD must
                  // match the `aud` the test JWTs are signed with.
                  ACCESS_TEAM_DOMAIN: "testteam.cloudflareaccess.com",
                  ACCESS_AUD: "test-aud-tag",
                },
              },
            }),
          ],
          test: {
            name: "worker",
            include: ["test/worker/**/*.test.ts"],
            setupFiles: ["./test/worker/apply-migrations.ts", "./test/worker/msw.ts"],
          },
        },
        {
          test: {
            name: "unit",
            environment: "node",
            include: ["test/unit/**/*.test.ts"],
          },
        },
        {
          // Content/build assertions and axe-core a11y over the built dist/
          // HTML, plus the scorecard-sync client script. Needs a prior
          // `npm run build` (the test:content script does this).
          test: {
            name: "dom",
            environment: "jsdom",
            include: ["test/dom/**/*.test.ts"],
            setupFiles: ["./test/dom/setup.ts"],
          },
        },
      ],
    },
  };
});
