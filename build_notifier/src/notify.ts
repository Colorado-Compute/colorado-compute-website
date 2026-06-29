/**
 * Orchestration for a single build event: decide whether it warrants an email,
 * fetch logs only when needed, render, and send.
 *
 * Side effects (log fetch, email send) are injected, so this whole decision
 * path is unit-tested in plain node with fakes. The real wiring lives in
 * index.ts.
 */

import type { BuildEmail, CloudflareEvent } from "./types";
import { getBuildStatus } from "./helpers";
import { buildBuildEmail } from "./format";

export interface NotifyDeps {
	fetchLogs(event: CloudflareEvent): Promise<string[]>;
	sendEmail(email: BuildEmail): Promise<void>;
}

export type NotifyResult =
	| { action: "invalid" }
	| { action: "skipped"; reason: string }
	| { action: "notified"; kind: "failed" | "canceled" };

/**
 * Policy: email on failures and cancellations only. Successful, started, and
 * queued builds are acknowledged silently, so a clean push to main never lands
 * in the inbox.
 */
export async function handleBuildEvent(
	event: CloudflareEvent,
	deps: NotifyDeps,
): Promise<NotifyResult> {
	if (!event?.type || !event?.payload || !event?.metadata) {
		return { action: "invalid" };
	}

	if (event.type.includes("started") || event.type.includes("queued")) {
		return { action: "skipped", reason: "build started or queued" };
	}

	const status = getBuildStatus(event);
	if (!status.isFailed && !status.isCancelled) {
		return { action: "skipped", reason: "build did not fail or cancel" };
	}

	// Logs are only needed to quote the error on a true failure; a cancellation
	// has no error to show.
	const logs = status.isFailed ? await deps.fetchLogs(event) : [];

	const email = buildBuildEmail(event, status, logs);
	if (!email) {
		return { action: "skipped", reason: "no email rendered" };
	}

	await deps.sendEmail(email);
	return { action: "notified", kind: status.isFailed ? "failed" : "canceled" };
}
