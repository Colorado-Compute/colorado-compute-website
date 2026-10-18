import { describe, it, expect } from "vitest";

import { buildBuildEmail } from "../src/format";
import { getBuildStatus } from "../src/helpers";
import { makeEvent } from "./fixtures";

// Brand guardrail encoded as a test: our copy must never carry an em dash
// (the movement repo's doctrine: no em dashes ever). The character is built
// from its code point so this source file holds no literal em-dash byte (the
// block hook denies one) while the assertion still checks the real character
// at runtime.
const EM_DASH = String.fromCharCode(0x2014);

describe("buildBuildEmail (failure)", () => {
	const event = makeEvent();
	const logs = ['[ERROR] Could not resolve "missing-module"'];
	const email = buildBuildEmail(event, getBuildStatus(event), logs)!;

	it("renders a failure subject with worker, branch, and short sha", () => {
		expect(email.subject).toBe("[Build failed] coloradoai-us (main @ abc123d)");
	});

	it("includes the inline error, branch, author, and commit in the text", () => {
		expect(email.text).toContain("Could not resolve");
		expect(email.text).toContain("main");
		expect(email.text).toContain("casey");
		expect(email.text).toContain("abc123d");
	});

	it("links the build logs and the commit in the html", () => {
		expect(email.html).toContain(
			"dash.cloudflare.com/b2a91f73db15c3e94d0bbdd0080f6425",
		);
		expect(email.html).toContain("github.com/Colorado-Compute/colorado-compute-website/commit/");
		expect(email.html).toContain("#8C4A2A"); // terracotta failure banner
	});

	it("carries no em dash in subject, text, or html", () => {
		expect(email.subject).not.toContain(EM_DASH);
		expect(email.text).not.toContain(EM_DASH);
		expect(email.html).not.toContain(EM_DASH);
	});
});

describe("buildBuildEmail (cancellation)", () => {
	const event = makeEvent();
	event.type = "cf.workersBuilds.worker.build.canceled";
	event.payload.buildOutcome = "canceled";
	const email = buildBuildEmail(event, getBuildStatus(event), [])!;

	it("renders a cancellation subject", () => {
		expect(email.subject).toBe("[Build canceled] coloradoai-us (main @ abc123d)");
	});

	it("shows no error section", () => {
		expect(email.text).not.toContain("Error:");
		expect(email.html).not.toContain("Error</div>");
		expect(email.html).toContain("#8B5E14"); // gold-ink cancellation banner
	});
});

describe("buildBuildEmail (other statuses)", () => {
	it("returns null for a successful build", () => {
		const e = makeEvent();
		e.type = "cf.workersBuilds.worker.build.succeeded";
		e.payload.buildOutcome = "success";
		expect(buildBuildEmail(e, getBuildStatus(e), [])).toBeNull();
	});
});

describe("buildBuildEmail (escaping)", () => {
	it("escapes HTML metacharacters in the commit message", () => {
		const e = makeEvent();
		e.payload.buildTriggerMetadata!.commitMessage = "fix <script>alert(1)</script>";
		const email = buildBuildEmail(e, getBuildStatus(e), ["Error: boom"])!;
		expect(email.html).not.toContain("<script>alert(1)</script>");
		expect(email.html).toContain("&lt;script&gt;");
	});
});
