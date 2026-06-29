/**
 * Cloudflare API access. The only network call this Worker makes: fetching a
 * failed build's logs so the email can quote the inline error. Branch, commit,
 * and author already arrive inside the event payload and need no API call.
 *
 * Uses the global fetch, so it is exercised in node tests with a stubbed fetch.
 */

import type { CloudflareEvent, LogsResponse } from "./types";

/** Cap on log pages, so a runaway truncation loop can never hang the consumer. */
const MAX_LOG_PAGES = 50;

/**
 * Fetch a build's logs, following pagination. Returns the log lines, or an empty
 * array on any failure (missing token, network error, non-OK response): the
 * caller degrades to a "No logs available" error line rather than dropping the
 * whole alert.
 */
export async function fetchBuildLogs(
	event: CloudflareEvent,
	apiToken: string,
): Promise<string[]> {
	const accountId = event.metadata?.accountId;
	const buildUuid = event.payload?.buildUuid;

	if (!accountId || !buildUuid || !apiToken) {
		return [];
	}

	const logs: string[] = [];

	try {
		let cursor: string | null = null;
		let pageCount = 0;

		do {
			const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/builds/builds/${buildUuid}/logs${cursor ? `?cursor=${cursor}` : ""}`;

			const res = await fetch(endpoint, {
				headers: { Authorization: `Bearer ${apiToken}` },
			});
			const data: LogsResponse = await res.json();

			if (data.result?.lines && data.result.lines.length > 0) {
				logs.push(...data.result.lines.map((l) => l[1]));
			}

			cursor = data.result?.truncated ? (data.result?.cursor ?? null) : null;
			pageCount++;
		} while (cursor && pageCount < MAX_LOG_PAGES);

		if (pageCount >= MAX_LOG_PAGES) {
			console.warn(
				`Reached max log pages (${MAX_LOG_PAGES}) for build ${buildUuid}`,
			);
		}
	} catch (error) {
		console.error("Failed to fetch build logs:", error);
	}

	return logs;
}
