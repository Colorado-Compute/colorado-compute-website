// Injection regression guards for the form endpoints (OWASP A03: Injection).
// The Worker writes to D1 with parameterized .bind() and reflects nothing back
// into an HTML response, so SQL injection and reflected XSS are structurally
// prevented. These tests pin that: a payload full of SQL metacharacters is
// stored as inert data with the table intact, and a script payload round-trips
// as data without ever being echoed. If someone later swaps a bound query for a
// string-concatenated one, the DROP-TABLE test turns red.

import { env, exports } from "cloudflare:workers";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { server } from "./server";

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const ORIGIN = "https://coloradoai.us";

function turnstile(success: boolean): void {
  server.use(http.post(SITEVERIFY, () => HttpResponse.json({ success })));
}

async function clearJoins(): Promise<void> {
  await env.DB.prepare("DELETE FROM join_submissions").run();
}

function joinBody(overrides: Record<string, string> = {}): FormData {
  const fd = new FormData();
  fd.set("name", "Ada Lovelace");
  fd.set("email", "ada@example.com");
  fd.set("organization", "Analytical Engines");
  fd.set("linkedin", "linkedin.com/in/ada");
  fd.set("note", "Excited to help.");
  fd.set("cf-turnstile-response", "dummy-token");
  fd.set("return_to", "/framework/");
  for (const [key, value] of Object.entries(overrides)) fd.set(key, value);
  return fd;
}

let nextIp = 0;
async function postJoin(body: FormData): Promise<Response> {
  return exports.default.fetch(
    new Request(`${ORIGIN}/api/join`, {
      method: "POST",
      body,
      redirect: "manual",
      headers: { "CF-Connecting-IP": `203.0.113.${(nextIp++ % 250) + 1}` },
    }),
  );
}

async function joinCount(): Promise<number> {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM join_submissions").first<{
    n: number;
  }>();
  return row?.n ?? 0;
}

describe("SQL injection is structurally prevented (parameterized writes)", () => {
  beforeEach(async () => {
    turnstile(true);
    await clearJoins();
  });
  afterEach(clearJoins);

  it("stores a DROP-TABLE payload as inert data and leaves the table intact", async () => {
    const payload = "Robert'); DROP TABLE join_submissions;--";
    const res = await postJoin(joinBody({ name: payload, note: payload }));
    expect(res.status).toBe(303);

    // The table still exists and accepts a follow-up write: proof nothing was
    // executed. (A concatenated query would have dropped it; this would throw.)
    const after = await postJoin(joinBody({ email: "second@example.com" }));
    expect(after.status).toBe(303);
    expect(await joinCount()).toBe(2);

    // The payload was stored verbatim as a value, not interpreted.
    const row = await env.DB.prepare(
      "SELECT name, note FROM join_submissions WHERE email = ?",
    )
      .bind("ada@example.com")
      .first<{ name: string; note: string }>();
    expect(row?.name).toBe(payload);
    expect(row?.note).toBe(payload);
  });

  it("treats a boolean-injection email shape as invalid, never as a clause", async () => {
    // " OR 1=1 -- is not a plausible email, so it is rejected before any write.
    const res = await postJoin(joinBody({ email: '" OR 1=1 --' }));
    expect(res.status).toBe(303);
    expect(new URL(res.headers.get("location") ?? "", ORIGIN).searchParams.get("error")).toBe(
      "invalid",
    );
    expect(await joinCount()).toBe(0);
  });
});

describe("script payloads round-trip as data and are never reflected", () => {
  beforeEach(async () => {
    turnstile(true);
    await clearJoins();
  });
  afterEach(clearJoins);

  it("stores a <script> note verbatim and responds with a bodyless redirect", async () => {
    const xss = "<script>alert(document.cookie)</script>";
    const res = await postJoin(joinBody({ note: xss }));
    expect(res.status).toBe(303);
    // The endpoint redirects; it never echoes the input into an HTML body.
    expect(await res.text()).toBe("");

    const row = await env.DB.prepare("SELECT note FROM join_submissions LIMIT 1").first<{
      note: string;
    }>();
    expect(row?.note).toBe(xss); // stored as data; rendering elsewhere is text-only
  });
});
