/**
 * The send adapter: the only module that touches the Workers runtime. It builds
 * a raw MIME message (mimetext) and hands it to the Cloudflare Email Sending
 * binding via a cloudflare:email EmailMessage, exactly as the site Worker's
 * JOIN_EMAIL path does. Kept tiny on purpose; node tests never import this file.
 */

import { EmailMessage } from "cloudflare:email";
import { createMimeMessage } from "mimetext";

import type { BuildEmail, Env } from "./types";

export async function sendBuildEmail(env: Env, email: BuildEmail): Promise<void> {
	const msg = createMimeMessage();
	msg.setSender({ name: env.NOTIFY_FROM_NAME, addr: env.NOTIFY_FROM });
	msg.setRecipient(env.NOTIFY_EMAIL);
	msg.setSubject(email.subject);
	// Order matters: text first, then html, so clients pick the html alternative.
	msg.addMessage({ contentType: "text/plain", data: email.text });
	msg.addMessage({ contentType: "text/html", data: email.html });

	await env.EMAIL.send(
		new EmailMessage(env.NOTIFY_FROM, env.NOTIFY_EMAIL, msg.asRaw()),
	);
}
