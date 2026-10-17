/**
 * Colorado Compute build notifier.
 *
 * Consumes Workers Builds events from a Cloudflare Queue (Event Subscriptions)
 * and emails paul@coloradoai.us when a build fails or is canceled. A standalone
 * Worker on purpose: a deploy safety net must not share fate with the Worker it
 * watches, so a broken coloradoai-us deploy cannot also silence the alert.
 *
 * @see README.md for the full setup runbook.
 * @see https://developers.cloudflare.com/queues/event-subscriptions/
 */

import type { CloudflareEvent, Env } from "./types";
import { fetchBuildLogs } from "./api";
import { handleBuildEvent } from "./notify";
import { sendBuildEmail } from "./send";

export default {
	// A queue-only Worker has no routes; this responds to a stray hit (or a
	// health probe) so the URL is not a bare error.
	async fetch(): Promise<Response> {
		return new Response("Colorado Compute build notifier. This Worker has no public routes.\n", {
			headers: { "content-type": "text/plain; charset=utf-8" },
		});
	},

	async queue(batch: MessageBatch<CloudflareEvent>, env: Env): Promise<void> {
		for (const message of batch.messages) {
			try {
				const result = await handleBuildEvent(message.body, {
					fetchLogs: (event) => fetchBuildLogs(event, env.CLOUDFLARE_API_TOKEN),
					sendEmail: (email) => sendBuildEmail(env, email),
				});

				if (result.action === "notified") {
					const worker = message.body?.source?.workerName ?? "worker";
					console.log(`Emailed ${result.kind} alert for ${worker}`);
				}

				// Done with this message: success, skip, or invalid all acknowledge.
				message.ack();
			} catch (error) {
				// A throw here means the send failed (log fetch swallows its own
				// errors). Retry rather than ack, so a transient Email Sending blip
				// gets the queue's remaining attempts before the alert is lost.
				console.error("Failed to process build event, will retry:", error);
				message.retry();
			}
		}
	},
} satisfies ExportedHandler<Env, CloudflareEvent>;
