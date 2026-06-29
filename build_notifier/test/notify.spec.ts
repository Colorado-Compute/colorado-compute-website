import { describe, it, expect, vi } from "vitest";

import { handleBuildEvent, type NotifyDeps } from "../src/notify";
import type { BuildEmail } from "../src/types";
import { makeEvent } from "./fixtures";

function fakeDeps(logs: string[] = ["[ERROR] boom"]) {
	const sent: BuildEmail[] = [];
	const deps: NotifyDeps = {
		fetchLogs: vi.fn(async () => logs),
		sendEmail: vi.fn(async (email: BuildEmail) => {
			sent.push(email);
		}),
	};
	return { deps, sent };
}

describe("handleBuildEvent", () => {
	it("emails on a failure and fetches logs for the error", async () => {
		const { deps, sent } = fakeDeps(['[ERROR] Could not resolve "x"']);
		const result = await handleBuildEvent(makeEvent(), deps);

		expect(result).toEqual({ action: "notified", kind: "failed" });
		expect(deps.fetchLogs).toHaveBeenCalledOnce();
		expect(deps.sendEmail).toHaveBeenCalledOnce();
		expect(sent[0]?.subject).toContain("[Build failed]");
		expect(sent[0]?.text).toContain("Could not resolve");
	});

	it("emails on a cancellation without fetching logs", async () => {
		const e = makeEvent();
		e.type = "cf.workersBuilds.worker.build.canceled";
		e.payload.buildOutcome = "canceled";
		const { deps, sent } = fakeDeps();

		const result = await handleBuildEvent(e, deps);

		expect(result).toEqual({ action: "notified", kind: "canceled" });
		expect(deps.fetchLogs).not.toHaveBeenCalled();
		expect(sent[0]?.subject).toContain("[Build canceled]");
	});

	it("stays silent on a successful build", async () => {
		const e = makeEvent();
		e.type = "cf.workersBuilds.worker.build.succeeded";
		e.payload.buildOutcome = "success";
		const { deps } = fakeDeps();

		const result = await handleBuildEvent(e, deps);

		expect(result.action).toBe("skipped");
		expect(deps.fetchLogs).not.toHaveBeenCalled();
		expect(deps.sendEmail).not.toHaveBeenCalled();
	});

	it("stays silent on a started build", async () => {
		const e = makeEvent();
		e.type = "cf.workersBuilds.worker.build.started";
		const { deps } = fakeDeps();

		const result = await handleBuildEvent(e, deps);

		expect(result.action).toBe("skipped");
		expect(deps.sendEmail).not.toHaveBeenCalled();
	});

	it("reports an invalid event without sending", async () => {
		const { deps } = fakeDeps();
		// Missing payload and metadata.
		const result = await handleBuildEvent({ type: "x" } as never, deps);

		expect(result).toEqual({ action: "invalid" });
		expect(deps.sendEmail).not.toHaveBeenCalled();
	});
});
