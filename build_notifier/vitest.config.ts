import { defineConfig } from "vitest/config";

// Plain node tests. The notifier's logic (helpers, formatting, orchestration)
// has no Workers-runtime dependency once the side effects are injected, so it
// runs without miniflare. The only runtime-bound file, src/send.ts, is never
// imported here.
export default defineConfig({
	test: {
		environment: "node",
		include: ["test/**/*.spec.ts"],
	},
});
