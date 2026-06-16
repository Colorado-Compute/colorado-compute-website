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
}
