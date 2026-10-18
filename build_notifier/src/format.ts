/**
 * Renders a build event into an email (subject, plain text, and HTML).
 *
 * Pure: no bindings, no network, no clock. That keeps the whole presentation
 * layer unit-testable in plain node and keeps the side effects (fetch, send)
 * out at the edges (api.ts, send.ts).
 *
 * Brand-aligned per 01_doctrine/brand_tokens.yaml in colorado-compute-movement:
 * palette hex only, no emoji, no em dashes, no drop shadows or gradients.
 * Terracotta carries the failure state (the Protect "warm red" role); Gold
 * Ink carries cancellation.
 */

import type { BuildEmail, BuildStatus, CloudflareEvent } from "./types";
import {
	extractAuthorName,
	extractBuildError,
	getCommitUrl,
	getDashboardUrl,
} from "./helpers";

// Brand tokens (01_doctrine/brand_tokens.yaml in colorado-compute-movement).
const C = {
	paper: "#F7F3EB",
	ink: "#15191F",
	stone: "#5A6068",
	mist: "#E8E4DC",
	pine: "#20543C",
	terracotta: "#8C4A2A", // Protect / failure
	goldInk: "#8B5E14", // cancellation
} as const;

const FONT_SANS =
	"-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Work Sans', Helvetica, Arial, sans-serif";
const FONT_MONO =
	"'JetBrains Mono', 'SF Mono', Consolas, 'Liberation Mono', monospace";

interface BuildFacts {
	worker: string;
	branch: string;
	sha: string;
	commitMessage: string;
	author: string;
	finishedAt: string;
	commitUrl: string | null;
	dashUrl: string | null;
}

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

function shortSha(hash: string | undefined): string {
	return hash ? hash.substring(0, 7) : "unknown";
}

/** Trim an ISO timestamp to "YYYY-MM-DD HH:MM:SS UTC" for display. */
function formatTimestamp(iso: string | undefined): string {
	if (!iso) return "unknown";
	const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})/.exec(iso);
	return m ? `${m[1]} ${m[2]} UTC` : iso;
}

function collectFacts(event: CloudflareEvent): BuildFacts {
	const meta = event.payload?.buildTriggerMetadata ?? {};
	return {
		worker: event.source?.workerName || meta.repoName || "Worker",
		branch: meta.branch || "unknown",
		sha: shortSha(meta.commitHash),
		commitMessage: (meta.commitMessage || "").split("\n")[0] ?? "",
		author: extractAuthorName(meta.author) || "unknown",
		finishedAt: formatTimestamp(event.payload?.stoppedAt || event.metadata?.eventTimestamp),
		commitUrl: getCommitUrl(event),
		dashUrl: getDashboardUrl(event),
	};
}

// =============================================================================
// PLAIN TEXT
// =============================================================================

function renderText(headline: string, f: BuildFacts, error: string | null): string {
	const lines = [
		headline,
		"",
		`Worker:    ${f.worker}`,
		`Branch:    ${f.branch}`,
		`Commit:    ${f.sha}${f.commitMessage ? `  ${f.commitMessage}` : ""}`,
		`Author:    ${f.author}`,
		`Finished:  ${f.finishedAt}`,
	];

	if (error) {
		lines.push("", "Error:", error);
	}

	lines.push("");
	if (f.dashUrl) lines.push(`Build logs:  ${f.dashUrl}`);
	if (f.commitUrl) lines.push(`Commit:      ${f.commitUrl}`);
	lines.push("", "Colorado Compute build notifier", "Build the next computers here, for every Coloradan.");

	return lines.join("\n");
}

// =============================================================================
// HTML
// =============================================================================

function detailRow(label: string, valueHtml: string): string {
	return `<tr>
      <td style="padding:4px 16px 4px 0;color:${C.stone};font-size:13px;white-space:nowrap;vertical-align:top;">${label}</td>
      <td style="padding:4px 0;color:${C.ink};font-size:13px;vertical-align:top;">${valueHtml}</td>
    </tr>`;
}

function renderHtml(
	label: string,
	bannerColor: string,
	f: BuildFacts,
	error: string | null,
): string {
	const commitCell = f.commitUrl
		? `<a href="${escapeHtml(f.commitUrl)}" style="color:${C.pine};text-decoration:underline;font-family:${FONT_MONO};">${escapeHtml(f.sha)}</a>`
		: `<span style="font-family:${FONT_MONO};">${escapeHtml(f.sha)}</span>`;
	const commitMsg = f.commitMessage
		? ` <span style="color:${C.stone};">${escapeHtml(f.commitMessage)}</span>`
		: "";

	const rows = [
		detailRow("Branch", `<span style="font-family:${FONT_MONO};">${escapeHtml(f.branch)}</span>`),
		detailRow("Commit", commitCell + commitMsg),
		detailRow("Author", escapeHtml(f.author)),
		detailRow("Finished", escapeHtml(f.finishedAt)),
	].join("");

	const errorBlock = error
		? `<div style="margin:20px 0 0;">
        <div style="color:${C.stone};font-size:13px;margin-bottom:6px;">Error</div>
        <pre style="margin:0;padding:14px 16px;background:${C.mist};border:1px solid ${C.stone};border-radius:8px;color:${C.ink};font-family:${FONT_MONO};font-size:12px;line-height:1.5;white-space:pre-wrap;word-break:break-word;overflow-x:auto;">${escapeHtml(error)}</pre>
      </div>`
		: "";

	const logsButton = f.dashUrl
		? `<div style="margin:24px 0 0;">
        <a href="${escapeHtml(f.dashUrl)}" style="display:inline-block;background:${C.pine};color:${C.paper};text-decoration:none;font-size:13px;font-weight:600;padding:10px 18px;border-radius:8px;">View build logs</a>
      </div>`
		: "";

	return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:${C.mist};font-family:${FONT_SANS};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:${C.paper};border:1px solid ${C.stone};border-radius:12px;overflow:hidden;">
      <tr>
        <td style="background:${bannerColor};padding:14px 24px;">
          <span style="color:${C.paper};font-size:13px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;">${label}</span>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <div style="font-size:20px;font-weight:700;color:${C.ink};margin:0 0 16px;">${escapeHtml(f.worker)}</div>
          <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;">${rows}</table>
          ${errorBlock}
          ${logsButton}
        </td>
      </tr>
      <tr>
        <td style="padding:14px 24px;border-top:1px solid ${C.mist};">
          <span style="color:${C.stone};font-size:12px;">Colorado Compute build notifier</span><br />
          <span style="color:${C.goldInk};font-size:12px;font-weight:600;">Build the next computers here, for every Coloradan.</span>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Render a failure or cancellation email. Returns null for any other status
 * (success, started, queued): those never send under the failures-and-
 * cancellations-only policy.
 */
export function buildBuildEmail(
	event: CloudflareEvent,
	status: BuildStatus,
	logs: string[],
): BuildEmail | null {
	const f = collectFacts(event);

	if (status.isFailed) {
		const error = extractBuildError(logs);
		return {
			subject: `[Build failed] ${f.worker} (${f.branch} @ ${f.sha})`,
			text: renderText(`Build failed: ${f.worker}`, f, error),
			html: renderHtml("Build failed", C.terracotta, f, error),
		};
	}

	if (status.isCancelled) {
		return {
			subject: `[Build canceled] ${f.worker} (${f.branch} @ ${f.sha})`,
			text: renderText(`Build canceled: ${f.worker}`, f, null),
			html: renderHtml("Build canceled", C.goldInk, f, null),
		};
	}

	return null;
}
