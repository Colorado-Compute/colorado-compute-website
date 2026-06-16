import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";

// Apply the D1 schema (migrations/) into this test file's in-memory database
// before its tests run. TEST_MIGRATIONS is the test-only binding wired up in
// vitest.config.ts; applyD1Migrations is idempotent, so re-running is safe.
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
