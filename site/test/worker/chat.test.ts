import { env } from "cloudflare:workers";
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";

import worker from "../../worker/index";

const ORIGIN = "https://coloradoai.us";

type AiResult = { output_text?: string; output?: unknown[]; response?: string };

// A mock Workers AI binding, injected per test so inference is deterministic and
// offline (Workers AI has no local emulator). `behavior` is a canned result to
// return, or an Error to throw (the inference-error path).
function mockAI(behavior: AiResult | Error) {
  return {
    run: async (_model: string, _body: unknown): Promise<AiResult> => {
      if (behavior instanceof Error) throw behavior;
      return behavior;
    },
  };
}

// Each request gets a fresh IP so it lands in its own rate-limit bucket (the
// pool enforces FORM_RATE_LIMIT locally). Pass a fixed ip to exercise the limit.
let nextIp = 0;
async function postChat(
  body: unknown,
  ai: ReturnType<typeof mockAI> | undefined,
  ip?: string,
): Promise<Response> {
  const ctx = createExecutionContext();
  const res = await worker.fetch(
    new Request(`${ORIGIN}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "CF-Connecting-IP": ip ?? `198.51.100.${(nextIp++ % 250) + 1}`,
      },
      body: JSON.stringify(body),
    }),
    { ...env, AI: ai } as unknown as Env,
    ctx,
  );
  await waitOnExecutionContext(ctx);
  return res;
}

function userTurn(content: string) {
  return { messages: [{ role: "user", content }], sessionId: "s-test" };
}

async function chatRows(): Promise<Record<string, unknown>[]> {
  const r = await env.DB.prepare("SELECT * FROM chat_logs ORDER BY id").all();
  return r.results as Record<string, unknown>[];
}
async function joinCount(): Promise<number> {
  const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM join_submissions").first<{ n: number }>();
  return r?.n ?? 0;
}

beforeEach(async () => {
  await env.DB.prepare("DELETE FROM chat_logs").run();
  await env.DB.prepare("DELETE FROM join_submissions").run();
});

describe("/api/chat reply handling", () => {
  it("answers from the Responses output_text field", async () => {
    const res = await postChat(
      { ...userTurn("What is Colorado Compute?"), mode: "anonymous" },
      mockAI({ output_text: "Colorado Compute is a movement of Coloradans." }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("application/json");
    expect(await res.json()).toEqual({ reply: "Colorado Compute is a movement of Coloradans." });
  });

  it("parses a reply from the Responses output[] array (skipping the reasoning item)", async () => {
    const res = await postChat(
      { ...userTurn("What is a photon?"), mode: "anonymous" },
      mockAI({
        output: [
          { type: "reasoning", content: [{ type: "reasoning_text", text: "thinking" }] },
          { type: "message", content: [{ type: "output_text", text: "A photon is a particle of light." }] },
        ],
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ reply: "A photon is a particle of light." });
  });

  it("falls back to the legacy response field (model-swap safety)", async () => {
    const res = await postChat(
      { ...userTurn("hi"), mode: "anonymous" },
      mockAI({ response: "Legacy field reply." }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ reply: "Legacy field reply." });
  });

  it("strips em dashes from the model reply (voice non-negotiable)", async () => {
    const res = await postChat(
      { ...userTurn("what are the pillars"), mode: "anonymous" },
      mockAI({ output_text: "The plan—Lead, Govern, and Protect—serves all Coloradans." }),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { reply: string };
    expect(data.reply).not.toMatch(/[—–]/);
    expect(data.reply).toBe("The plan, Lead, Govern, and Protect, serves all Coloradans.");
  });

  it("strips markdown so the plain-text bubble reads cleanly", async () => {
    const res = await postChat(
      { ...userTurn("tell me about lead"), mode: "anonymous" },
      mockAI({ output_text: "**Lead** builds the AI economy:\n- chips\n- quantum\n## Why it matters\nIt creates jobs. Visit `/lead/`." }),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { reply: string };
    expect(data.reply).not.toMatch(/[*#`]/);
    expect(data.reply).not.toMatch(/^\s*-\s/m);
    expect(data.reply).toContain("Lead builds the AI economy:");
    expect(data.reply).toContain("chips");
    expect(data.reply).toContain("Why it matters");
    expect(data.reply).toContain("Visit /lead/.");
  });

  it("degrades to the contact fallback on empty output", async () => {
    const res = await postChat({ ...userTurn("hi"), mode: "anonymous" }, mockAI({ output_text: "" }));
    expect(res.status).toBe(503);
    const data = (await res.json()) as { fallback?: boolean; reply?: string };
    expect(data.fallback).toBe(true);
    expect(data.reply).toContain("/contact/");
    expect(data.reply).not.toContain("paul@coloradoai.us");
    expect(data.reply).not.toContain("paul@coloradocompute.org");
  });

  it("degrades to the contact fallback on an inference error", async () => {
    const res = await postChat(
      { ...userTurn("hi"), mode: "anonymous" },
      mockAI(new Error("inference boom")),
    );
    expect(res.status).toBe(503);
    const data = (await res.json()) as { fallback?: boolean; reply?: string };
    expect(data.fallback).toBe(true);
    expect(data.reply).toContain("/contact/");
    expect(data.reply).not.toContain("paul@coloradoai.us");
    expect(data.reply).not.toContain("paul@coloradocompute.org");
  });

  it("degrades to the contact fallback when the AI binding is missing", async () => {
    const res = await postChat({ ...userTurn("hi"), mode: "anonymous" }, undefined);
    expect(res.status).toBe(503);
    const data = (await res.json()) as { fallback?: boolean; reply?: string };
    expect(data.fallback).toBe(true);
    expect(data.reply).toContain("/contact/");
    expect(data.reply).not.toContain("paul@coloradoai.us");
    expect(data.reply).not.toContain("paul@coloradocompute.org");
  });
});

describe("/api/chat input validation", () => {
  it("rejects an empty messages array with a prompt to type a question", async () => {
    const res = await postChat({ messages: [], mode: "anonymous", sessionId: "s" }, mockAI({ output_text: "x" }));
    expect(res.status).toBe(400);
    const data = (await res.json()) as { fallback?: boolean; reply?: string };
    expect(data.fallback).toBe(true);
    expect(data.reply).toContain("type a question");
  });

  it("rejects when the last turn is not a user message", async () => {
    const res = await postChat(
      { messages: [{ role: "assistant", content: "hello" }], mode: "anonymous", sessionId: "s" },
      mockAI({ output_text: "x" }),
    );
    expect(res.status).toBe(400);
  });

  it("rejects unparsable JSON", async () => {
    const ctx = createExecutionContext();
    const res = await worker.fetch(
      new Request(`${ORIGIN}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.240" },
        body: "{not json",
      }),
      { ...env, AI: mockAI({ output_text: "x" }) } as unknown as Env,
      ctx,
    );
    await waitOnExecutionContext(ctx);
    expect(res.status).toBe(400);
  });

  it("rate-limits a hammering IP down to the contact fallback", async () => {
    // The pool's rate-limit binding is a fixed window keyed to wall-clock 60s
    // boundaries (it counts per Math.floor(Date.now() / 60_000) and wipes the
    // count when that ticks over). Racing real requests at it is therefore
    // timing-dependent: a burst that straddles a :00 boundary splits across two
    // windows and can leave fewer than the limit on each side, so NOTHING trips
    // and the assertion sees all 200s. That is the flaky false failure this test
    // caused on #202 under CI load.
    //
    // So drive the over-limit path through the limiter seam the form tests use
    // (see ratelimit.test.ts): stub CHAT_RATE_LIMIT to report over the limit and
    // assert the handler degrades to the contact fallback. This pins the part
    // that is actually ours (the throttle response) with zero timing dependence.
    // The binding's real budget (30 requests / 60s) is covered separately by
    // wrangler-config.security.test.ts.
    const overLimit = { limit: async () => ({ success: false }) };
    const ctx = createExecutionContext();
    const res = await worker.fetch(
      new Request(`${ORIGIN}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.111" },
        body: JSON.stringify({ ...userTurn("q"), mode: "anonymous" }),
      }),
      { ...env, AI: mockAI({ output_text: "ok" }), CHAT_RATE_LIMIT: overLimit } as unknown as Env,
      ctx,
    );
    await waitOnExecutionContext(ctx);
    expect(res.status).toBe(429);
    // The throttle degrades to the contact fallback, not a hard error.
    const data = (await res.json()) as { fallback?: boolean; reply?: string };
    expect(data.fallback).toBe(true);
    expect(data.reply).toContain("/contact/");
  });
});

describe("/api/chat logging", () => {
  it("anonymous mode stores the conversation with no name or email, and adds no contact", async () => {
    const res = await postChat(
      { ...userTurn("hello"), mode: "anonymous", name: "Ada", email: "ada@example.com" },
      mockAI({ output_text: "Hi there." }),
    );
    expect(res.status).toBe(200);
    const rows = await chatRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].mode).toBe("anonymous");
    expect(rows[0].name).toBeNull();
    expect(rows[0].email).toBeNull();
    expect(rows[0].question).toBe("hello");
    expect(rows[0].reply).toBe("Hi there.");
    expect(await joinCount()).toBe(0);
  });

  it("share mode stores name and email and adds the contact to the join list", async () => {
    const res = await postChat(
      { ...userTurn("hello"), mode: "share", name: "Bob Builder", email: "bob@example.com" },
      mockAI({ output_text: "Hi Bob." }),
    );
    expect(res.status).toBe(200);
    const rows = await chatRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].mode).toBe("share");
    expect(rows[0].name).toBe("Bob Builder");
    expect(rows[0].email).toBe("bob@example.com");
    expect(await joinCount()).toBe(1);
    const join = await env.DB.prepare("SELECT * FROM join_submissions LIMIT 1").first<Record<string, unknown>>();
    expect(join?.email).toBe("bob@example.com");
    expect(String(join?.note)).toContain("Ask Colorado Compute");
  });

  it("does not re-add or re-ping an email already on the list (dedup, one ping per new contact)", async () => {
    const body = { mode: "share", name: "Bob Builder", email: "bob@example.com" };
    await postChat({ ...body, messages: [{ role: "user", content: "q1" }], sessionId: "sB" }, mockAI({ output_text: "a1" }));
    await postChat({ ...body, messages: [{ role: "user", content: "q2" }], sessionId: "sB" }, mockAI({ output_text: "a2" }));
    expect((await chatRows()).length).toBe(2);
    expect(await joinCount()).toBe(1); // added once, not twice
  });

  it("stores the identity once per conversation, not on every turn (PII minimization)", async () => {
    const body = { mode: "share", name: "Cy Conversational", email: "cy@example.com", sessionId: "sID" };
    await postChat({ ...body, messages: [{ role: "user", content: "q1" }] }, mockAI({ output_text: "a1" }));
    await postChat({ ...body, messages: [{ role: "user", content: "q2" }] }, mockAI({ output_text: "a2" }));
    await postChat({ ...body, messages: [{ role: "user", content: "q3" }] }, mockAI({ output_text: "a3" }));
    const rows = await chatRows();
    expect(rows).toHaveLength(3);
    // Identity captured on the first turn only.
    expect(rows[0].name).toBe("Cy Conversational");
    expect(rows[0].email).toBe("cy@example.com");
    expect(rows[1].name).toBeNull();
    expect(rows[1].email).toBeNull();
    expect(rows[2].email).toBeNull();
    // But the email count of identity-bearing rows is exactly one.
    const withEmail = rows.filter((r) => r.email !== null);
    expect(withEmail).toHaveLength(1);
  });

  it("captures identity on the first turn it is provided, even if filled mid-chat", async () => {
    // Turn 1 shares nothing; turn 2 fills the email. Identity lands on turn 2.
    await postChat({ mode: "share", sessionId: "sLate", messages: [{ role: "user", content: "q1" }] }, mockAI({ output_text: "a1" }));
    await postChat(
      { mode: "share", name: "Deferred Dan", email: "dan@example.com", sessionId: "sLate", messages: [{ role: "user", content: "q2" }] },
      mockAI({ output_text: "a2" }),
    );
    const rows = await chatRows();
    expect(rows[0].email).toBeNull();
    expect(rows[1].email).toBe("dan@example.com");
    expect(await joinCount()).toBe(1);
  });

  it("switching to anonymous mid-chat stops identity capture", async () => {
    await postChat(
      { messages: [{ role: "user", content: "q1" }], sessionId: "sC", mode: "share", name: "Cara", email: "cara@example.com" },
      mockAI({ output_text: "a1" }),
    );
    await postChat(
      {
        messages: [
          { role: "user", content: "q1" },
          { role: "assistant", content: "a1" },
          { role: "user", content: "q2" },
        ],
        sessionId: "sC",
        mode: "anonymous",
        name: "Cara",
        email: "cara@example.com",
      },
      mockAI({ output_text: "a2" }),
    );
    const rows = await chatRows();
    expect(rows).toHaveLength(2);
    expect(rows[1].mode).toBe("anonymous");
    expect(rows[1].name).toBeNull();
    expect(rows[1].email).toBeNull();
    expect(await joinCount()).toBe(1); // the anonymous turn added nothing new
  });

  it("logs the turn even when the assistant falls back", async () => {
    const res = await postChat({ ...userTurn("hi"), mode: "anonymous" }, mockAI(new Error("boom")));
    expect(res.status).toBe(503);
    const rows = await chatRows();
    expect(rows).toHaveLength(1);
    expect(String(rows[0].reply)).toContain("/contact/");
  });

  it("never stores an IP: the chat_logs schema has no ip column", async () => {
    const cols = await env.DB.prepare("PRAGMA table_info(chat_logs)").all();
    const names = (cols.results as { name: string }[]).map((c) => c.name);
    expect(names).not.toContain("ip");
    expect(names).toEqual(["id", "created_at", "session_id", "mode", "name", "email", "question", "reply"]);
  });
});
