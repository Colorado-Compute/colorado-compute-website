import { describe, it, expect } from "vitest";

import {
	extractAuthorName,
	extractBuildError,
	getBuildStatus,
	getCommitUrl,
	getDashboardUrl,
} from "../src/helpers";
import { makeEvent } from "./fixtures";

describe("getBuildStatus", () => {
	it("classifies a failed build", () => {
		const status = getBuildStatus(makeEvent());
		expect(status).toEqual({ isSucceeded: false, isFailed: true, isCancelled: false });
	});

	it("classifies a succeeded build", () => {
		const e = makeEvent();
		e.type = "cf.workersBuilds.worker.build.succeeded";
		e.payload.buildOutcome = "success";
		const status = getBuildStatus(e);
		expect(status.isSucceeded).toBe(true);
		expect(status.isFailed).toBe(false);
	});

	it("classifies a dedicated canceled event", () => {
		const e = makeEvent();
		e.type = "cf.workersBuilds.worker.build.canceled";
		e.payload.buildOutcome = "canceled";
		const status = getBuildStatus(e);
		expect(status.isCancelled).toBe(true);
		expect(status.isFailed).toBe(false);
	});

	it("treats a failed event with a canceled outcome as a cancellation", () => {
		const e = makeEvent();
		e.payload.buildOutcome = "canceled";
		const status = getBuildStatus(e);
		expect(status.isCancelled).toBe(true);
		expect(status.isFailed).toBe(false);
	});
});

describe("extractAuthorName", () => {
	it("takes the local part of an email", () => {
		expect(extractAuthorName("casey@example.com")).toBe("casey");
	});

	it("passes through a bare handle", () => {
		expect(extractAuthorName("casey")).toBe("casey");
	});

	it("returns null for an empty author", () => {
		expect(extractAuthorName(undefined)).toBeNull();
		expect(extractAuthorName("")).toBeNull();
	});
});

describe("getCommitUrl", () => {
	it("builds a GitHub commit URL", () => {
		expect(getCommitUrl(makeEvent())).toBe(
			"https://github.com/Colorado-Compute/colorado-compute-website/commit/abc123def4567890",
		);
	});

	it("builds a GitLab commit URL", () => {
		const e = makeEvent();
		e.payload.buildTriggerMetadata!.providerType = "gitlab";
		expect(getCommitUrl(e)).toBe(
			"https://gitlab.com/Colorado-Compute/colorado-compute-website/-/commit/abc123def4567890",
		);
	});

	it("returns null when provider metadata is missing", () => {
		const e = makeEvent();
		e.payload.buildTriggerMetadata!.providerAccountName = undefined;
		expect(getCommitUrl(e)).toBeNull();
	});
});

describe("getDashboardUrl", () => {
	it("builds a dashboard build URL", () => {
		expect(getDashboardUrl(makeEvent())).toBe(
			"https://dash.cloudflare.com/b2a91f73db15c3e94d0bbdd0080f6425/workers/services/view/coloradoai-us/production/builds/build-1234abcd",
		);
	});

	it("returns null without an account id", () => {
		const e = makeEvent();
		e.metadata.accountId = "";
		expect(getDashboardUrl(e)).toBeNull();
	});
});

describe("extractBuildError", () => {
	it("returns the first error and ignores later ones", () => {
		const logs = [
			"Installing dependencies...",
			'✘ [ERROR] Could not resolve "missing-module"',
			"    at /src/index.ts:10:5",
			"✘ [ERROR] Second error",
		];
		const error = extractBuildError(logs);
		expect(error).toContain("Could not resolve");
		expect(error).not.toContain("Second error");
	});

	it("returns a fallback for empty logs", () => {
		expect(extractBuildError([])).toBe("No logs available");
	});

	it("skips build metadata lines", () => {
		const logs = [
			"Total Upload: 100 KiB",
			"Worker Startup Time: 5ms",
			"✘ [ERROR] Actual error here",
		];
		expect(extractBuildError(logs)).toContain("Actual error here");
	});

	it("falls back to a keyword match when no marker line exists", () => {
		const logs = ["doing work", "Cannot find module 'left-pad'", "done"];
		expect(extractBuildError(logs)).toContain("Cannot find module");
	});

	it("truncates very long errors", () => {
		const long = "Error: " + "x".repeat(800);
		const out = extractBuildError([long]);
		expect(out.length).toBeLessThanOrEqual(503);
		expect(out.endsWith("...")).toBe(true);
	});
});
