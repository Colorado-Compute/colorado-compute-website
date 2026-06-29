/**
 * Pure helpers for processing build events.
 *
 * Adapted from Cloudflare's workers-builds-notifications-template
 * (https://github.com/cloudflare/templates), trimmed to the failure and
 * cancellation paths this notifier cares about. No I/O here, so every function
 * is unit-tested in plain node.
 */

import type { CloudflareEvent, BuildStatus } from "./types";

// =============================================================================
// BUILD STATUS
// =============================================================================

/**
 * Classify a build event. Handles both "canceled" and "cancelled" spellings,
 * and treats a failed event carrying a cancelled outcome as a cancellation.
 */
export function getBuildStatus(event: CloudflareEvent): BuildStatus {
	const buildOutcome = event.payload?.buildOutcome;
	const isCancelled =
		buildOutcome === "canceled" ||
		buildOutcome === "cancelled" ||
		event.type?.includes("canceled") ||
		event.type?.includes("cancelled");
	const isFailed = Boolean(event.type?.includes("failed")) && !isCancelled;
	const isSucceeded = Boolean(event.type?.includes("succeeded"));

	return { isSucceeded, isFailed, isCancelled };
}

// =============================================================================
// METADATA EXTRACTION
// =============================================================================

/**
 * Extract a human author name from an author field that may be an email.
 * "casey@example.com" becomes "casey"; a bare handle passes through.
 */
export function extractAuthorName(author: string | undefined): string | null {
	if (!author) return null;
	if (author.includes("@")) {
		const name = author.split("@")[0];
		return name || author;
	}
	return author;
}

/** GitHub or GitLab commit URL, or null when the provider is unknown. */
export function getCommitUrl(event: CloudflareEvent): string | null {
	const meta = event.payload?.buildTriggerMetadata;
	if (!meta?.repoName || !meta?.commitHash || !meta?.providerAccountName) {
		return null;
	}

	if (meta.providerType === "github") {
		return `https://github.com/${meta.providerAccountName}/${meta.repoName}/commit/${meta.commitHash}`;
	}
	if (meta.providerType === "gitlab") {
		return `https://gitlab.com/${meta.providerAccountName}/${meta.repoName}/-/commit/${meta.commitHash}`;
	}
	return null;
}

/** Cloudflare dashboard URL for the build (the "view logs" destination). */
export function getDashboardUrl(event: CloudflareEvent): string | null {
	const accountId = event.metadata?.accountId;
	const buildUuid = event.payload?.buildUuid;
	const workerName =
		event.source?.workerName ||
		event.payload?.buildTriggerMetadata?.repoName ||
		"worker";

	if (!accountId || !buildUuid) return null;

	return `https://dash.cloudflare.com/${accountId}/workers/services/view/${workerName}/production/builds/${buildUuid}`;
}

// =============================================================================
// ERROR EXTRACTION
// =============================================================================

// Build metadata lines, not errors.
const IGNORE_PATTERNS = [
	/^Total Upload:/i,
	/^Total Size:/i,
	/\/\s*gzip:/i,
	/^\d+\.\d+\s*(KiB|MiB|B)/i,
	/^Uploaded/i,
	/^Published/i,
	/^Worker Startup Time:/i,
	/^🌀/,
];

// Primary error markers, most specific first.
const ERROR_PATTERNS = [
	/^✘\s*\[ERROR\]/i,
	/^\[ERROR\]/i,
	/^ERROR:/i,
	/^Error:/,
	/^❌/,
];

// Fallback keywords when no marker line is present.
const ERROR_KEYWORDS = [
	"Module not found",
	"Cannot find module",
	"Compilation failed",
	"Build failed",
	"SyntaxError:",
	"TypeError:",
	"ReferenceError:",
	"failed to",
	"Failed to",
];

/**
 * Pull the most relevant error out of the build logs. Prefers the FIRST error
 * (usually the root cause) over the last, and truncates to 500 characters.
 */
export function extractBuildError(logs: string[]): string {
	if (!logs || logs.length === 0) {
		return "No logs available";
	}

	for (let i = 0; i < logs.length; i++) {
		const line = logs[i];
		if (!line?.trim()) continue;
		if (line.trim().startsWith("at ")) continue; // stack frame
		if (IGNORE_PATTERNS.some((pattern) => pattern.test(line))) continue;

		if (ERROR_PATTERNS.some((pattern) => pattern.test(line))) {
			let errorMsg = line.trim();

			// Include the next line as context when it is not a frame or metadata.
			const nextRaw = logs[i + 1];
			if (nextRaw) {
				const nextLine = nextRaw.trim();
				if (
					nextLine &&
					!nextLine.startsWith("at ") &&
					!IGNORE_PATTERNS.some((pattern) => pattern.test(nextLine))
				) {
					errorMsg += "\n" + nextLine;
				}
			}

			return truncate(errorMsg, 500);
		}
	}

	for (let i = 0; i < logs.length; i++) {
		const line = logs[i];
		if (!line?.trim()) continue;
		if (IGNORE_PATTERNS.some((pattern) => pattern.test(line))) continue;

		if (ERROR_KEYWORDS.some((keyword) => line.includes(keyword))) {
			return truncate(line.trim(), 500);
		}
	}

	for (let i = logs.length - 1; i >= 0; i--) {
		const line = logs[i]?.trim();
		if (line && !IGNORE_PATTERNS.some((pattern) => pattern.test(line))) {
			return truncate(line, 500);
		}
	}

	return "Build failed";
}

function truncate(str: string, maxLength: number): string {
	return str.length > maxLength ? str.substring(0, maxLength) + "..." : str;
}
