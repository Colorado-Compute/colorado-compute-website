import type { CloudflareEvent } from "../src/types";

/**
 * A representative coloradoai-us failed-build event. Each call returns a fresh
 * object, so tests can mutate it freely.
 */
export function makeEvent(overrides: Partial<CloudflareEvent> = {}): CloudflareEvent {
	return {
		type: "cf.workersBuilds.worker.build.failed",
		source: { type: "workersBuilds.worker", workerName: "coloradoai-us" },
		payload: {
			buildUuid: "build-1234abcd",
			status: "failed",
			buildOutcome: "failure",
			createdAt: "2026-06-29T02:48:57.132Z",
			stoppedAt: "2026-06-29T02:50:15.132Z",
			buildTriggerMetadata: {
				buildTriggerSource: "push_event",
				branch: "main",
				commitHash: "abc123def4567890",
				commitMessage: "Site: tweak the footer",
				author: "casey@example.com",
				buildCommand: "npm run build",
				deployCommand: "npx wrangler deploy",
				rootDirectory: "site/",
				repoName: "colorado-compute-website",
				providerAccountName: "Colorado-Compute",
				providerType: "github",
			},
		},
		metadata: {
			accountId: "b2a91f73db15c3e94d0bbdd0080f6425",
			eventSubscriptionId: "sub-1",
			eventSchemaVersion: 1,
			eventTimestamp: "2026-06-29T02:48:57.132Z",
		},
		...overrides,
	};
}
