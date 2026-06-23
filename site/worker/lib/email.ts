// Pure MIME-email builder for the form Worker. Extracted from worker/index.ts so
// it can be unit-tested in plain Node: index.ts imports "cloudflare:email", which
// only resolves inside the Workers runtime, so importing it from a Node test
// would crash on load (the same reason validate.ts is its own module).
//
// The header-bound fields (subject, reply-to address, sender name) are passed
// through singleLine as a SECOND layer of MIME-header-injection defense, on top
// of the handlers that already sanitize form input. The body keeps its newlines,
// because newlines in the body are not header separators.

import { createMimeMessage, Mailbox } from "mimetext";

import { singleLine } from "./validate";

export interface EmailParts {
  senderName: string;
  senderAddr: string;
  to: string;
  subject: string;
  replyTo: string;
  bodyText: string;
}

// Build the raw RFC 5322 message string. The caller wraps it in a
// cloudflare:email EmailMessage and sends it; keeping this pure makes the
// header-injection property unit-testable.
export function buildEmailRaw(parts: EmailParts): string {
  const msg = createMimeMessage();
  msg.setSender({ name: singleLine(parts.senderName), addr: parts.senderAddr });
  msg.setRecipient(parts.to);
  msg.setSubject(singleLine(parts.subject));
  msg.setHeader("Reply-To", new Mailbox(singleLine(parts.replyTo)));
  msg.addMessage({ contentType: "text/plain", data: parts.bodyText });
  return msg.asRaw();
}
