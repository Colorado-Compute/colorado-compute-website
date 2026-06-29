// Configuration-invariant guard for the Cloudflare Worker. The hosting posture
// (no public workers.dev surface, rate limits in place, the Worker runs first
// for all routes, no secrets in the committed config) lives in wrangler.jsonc,
// which no runtime test can see. This reads the file and pins those invariants,
// so a future edit that, say, flips workers_dev on or drops a rate-limit binding
// fails CI instead of silently widening the attack surface.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const CONFIG_URL = new URL("../../wrangler.jsonc", import.meta.url);

// Minimal JSONC reader: strip whole-line // comments (all this file uses) and any
// trailing commas, then JSON.parse. If a future edit puts a // inside a string
// value this would need a real JSONC parser; the test would fail loudly (parse
// error) rather than pass wrongly, which is the safe failure direction.
function readJsonc(url: URL): Record<string, unknown> {
  const text = readFileSync(url, "utf8");
  const noComments = text
    .split("\n")
    .filter((line) => !line.trim().startsWith("//"))
    .join("\n");
  const noTrailingCommas = noComments.replace(/,(\s*[}\]])/g, "$1");
  return JSON.parse(noTrailingCommas) as Record<string, unknown>;
}

const config = readJsonc(CONFIG_URL);

describe("wrangler.jsonc hosting invariants", () => {
  it("keeps the public workers.dev subdomain off (production serves only the apex)", () => {
    expect(config.workers_dev).toBe(false);
  });

  it("runs the Worker first for all routes (so security headers apply to static pages too)", () => {
    const assets = config.assets as Record<string, unknown>;
    expect(assets).toBeDefined();
    expect(assets.run_worker_first).toBe(true);
  });

  it("enables nodejs_compat and pins a compatibility date", () => {
    expect(config.compatibility_flags).toContain("nodejs_compat");
    expect(typeof config.compatibility_date).toBe("string");
    expect(config.compatibility_date as string).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("declares both rate-limit bindings with their intended budgets", () => {
    const limits = config.ratelimits as Array<{
      name: string;
      simple: { limit: number; period: number };
    }>;
    const byName = Object.fromEntries(limits.map((l) => [l.name, l.simple]));
    expect(byName.FORM_RATE_LIMIT).toEqual({ limit: 10, period: 60 });
    expect(byName.CHAT_RATE_LIMIT).toEqual({ limit: 30, period: 60 });
  });

  it("declares the DB, AI, and email bindings the Worker depends on", () => {
    const d1 = config.d1_databases as Array<{ binding: string }>;
    expect(d1.some((d) => d.binding === "DB")).toBe(true);
    expect((config.ai as { binding: string }).binding).toBe("AI");
    const email = config.send_email as Array<{ name: string }>;
    expect(email.some((e) => e.name === "JOIN_EMAIL")).toBe(true);
  });
});

// The config must never carry a secret. Turnstile's secret is a Worker secret
// set out-of-band; the only sensitive-looking value allowed here is the D1
// database id, which is an opaque resource handle, not a credential.
describe("wrangler.jsonc carries no secrets", () => {
  it("has no key whose name signals a credential", () => {
    const raw = readFileSync(CONFIG_URL, "utf8").toLowerCase();
    // Property names that would indicate a leaked secret in the committed file.
    expect(raw).not.toMatch(/"(secret|api_key|apikey|token|password|access_key)"\s*:/);
  });

  it("does not inline the Turnstile secret (it is a Worker secret)", () => {
    const raw = readFileSync(CONFIG_URL, "utf8");
    expect(raw).not.toContain("TURNSTILE_SECRET_KEY=");
    // No "vars" block smuggling the secret in as a plain build variable.
    expect(config.vars ?? {}).not.toHaveProperty("TURNSTILE_SECRET_KEY");
  });
});
