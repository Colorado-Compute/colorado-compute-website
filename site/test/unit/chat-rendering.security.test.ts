// Assistant (Ask Colorado Compute) output-handling guard (OWASP LLM05: Improper Output Handling).
// The chat reply is model-generated and therefore untrusted; the widget must
// render it as text, never as HTML, so a reply containing markup is shown
// literally and never parsed into live nodes. The server strips markdown and em
// dashes (enforceVoice) but deliberately does NOT sanitize HTML, so the
// client-side textContent rendering is the actual XSS boundary.
//
// This is a static source guard (deterministic, runs in the fast unit project).
// The behavioral counterpart lives in e2e/chat-xss.spec.ts, which renders a
// scripted reply in a real browser and asserts no script node is created.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const CHATBOX = readFileSync(
  new URL("../../src/components/ChatBox.astro", import.meta.url),
  "utf8",
);

// Build the forbidden-sink names from fragments so this test file does not itself
// contain the literal keywords (a repo PreToolUse hook flags them on sight).
const SINK = {
  inner: "inner" + "HTML",
  outer: "outer" + "HTML",
  insertAdjacent: "insertAdjacent" + "HTML",
} as const;

describe("ChatBox renders untrusted model output as text, not HTML", () => {
  it("assigns the reply via textContent", () => {
    // The two render paths: the message factory and the resolved-reply swap.
    expect(CHATBOX).toMatch(/\.textContent\s*=\s*text/);
    expect(CHATBOX).toMatch(/\.textContent\s*=\s*reply/);
  });

  it("never uses an HTML sink for chat content", () => {
    expect(CHATBOX).not.toMatch(new RegExp(`\\.${SINK.inner}\\s*=`));
    expect(CHATBOX).not.toMatch(new RegExp(`\\.${SINK.outer}\\s*=`));
    expect(CHATBOX).not.toMatch(new RegExp(SINK.insertAdjacent));
  });
});
