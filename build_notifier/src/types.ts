/**
 * Type definitions for the build-notifier Worker.
 *
 * `CloudflareEvent` mirrors the Workers Builds event that Event Subscriptions
 * publishes to the queue. See the README "Event schema" section and
 * https://developers.cloudflare.com/queues/event-subscriptions/events-schemas/.
 */

// Type-only import: erased at build time, so node tests that import this module
// never resolve the Workers-runtime "cloudflare:email" module. The runtime value
// import lives in send.ts, which the tests never load.
import type { EmailMessage } from "cloudflare:email";

// =============================================================================
// ENVIRONMENT
// =============================================================================

/** The runtime shape of a send_email binding (Cloudflare Email Sending). */
export interface SendEmailBinding {
	send(message: EmailMessage): Promise<void>;
}

export interface Env {
	// Cloudflare Email Sending binding (declared as send_email in wrangler.jsonc).
	// Same mechanism the site Worker's JOIN_EMAIL path uses: a cloudflare:email
	// EmailMessage built from raw MIME and handed to the binding's send().
	EMAIL: SendEmailBinding;
	// Read-only Cloudflare API token (Workers Builds Configuration: Read +
	// Workers Scripts: Read). Used only to fetch a failed build's logs so the
	// email can quote the inline error. A secret, set with `wrangler secret put`.
	CLOUDFLARE_API_TOKEN: string;
	// Recipient and From, kept as plain vars so they change without a code edit.
	NOTIFY_EMAIL: string;
	NOTIFY_FROM: string;
	NOTIFY_FROM_NAME: string;
}

// =============================================================================
// WORKERS BUILDS EVENTS
// =============================================================================

export interface BuildTriggerMetadata {
	buildTriggerSource?: string;
	branch?: string;
	commitHash?: string;
	commitMessage?: string;
	author?: string;
	buildCommand?: string;
	deployCommand?: string;
	rootDirectory?: string;
	repoName?: string;
	providerAccountName?: string;
	providerType?: string;
}

export interface CloudflareEvent {
	type: string;
	source: {
		type: string;
		workerName?: string;
	};
	payload: {
		buildUuid: string;
		status: string;
		buildOutcome: "success" | "failure" | "canceled" | "cancelled" | null;
		createdAt: string;
		initializingAt?: string;
		runningAt?: string;
		stoppedAt?: string;
		buildTriggerMetadata?: BuildTriggerMetadata;
	};
	metadata: {
		accountId: string;
		eventSubscriptionId?: string;
		eventSchemaVersion?: number;
		eventTimestamp: string;
	};
}

// =============================================================================
// DERIVED SHAPES
// =============================================================================

export interface BuildStatus {
	isSucceeded: boolean;
	isFailed: boolean;
	isCancelled: boolean;
}

export interface LogsResponse {
	result?: {
		lines?: [number, string][];
		truncated?: boolean;
		cursor?: string;
	};
}

/** A rendered notification, transport-neutral so it is trivial to unit-test. */
export interface BuildEmail {
	subject: string;
	text: string;
	html: string;
}
