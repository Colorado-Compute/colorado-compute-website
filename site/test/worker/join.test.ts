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

// Base valid join body. Commitments are appended per test (the Worker reads
// them with getAll), and any field can be overridden via `fd.set`.
function joinBody(overrides: Record<string, string> = {}): FormData {
  const fd = new FormData();
  fd.set("name", "Ada Lovelace");
  fd.set("email", "ada@example.com");
  fd.set("organization", "Analytical Engines");
  fd.set("linkedin", "linkedin.com/in/ada");
  fd.set("note", "Excited to help.");
  fd.set("cf-turnstile-response", "dummy-token");
  fd.set("return_to", "/framework/");
  // No `ts`: the submit-speed gate only fires when ts > 0, so omitting it keeps
  // the happy path deterministic.
  for (const [key, value] of Object.entries(overrides)) fd.set(key, value);
  return fd;
}

// A fresh CF-Connecting-IP per request so each test gets its own rate-limit
// bucket (the Worker pool enforces the FORM_RATE_LIMIT binding locally; without
// unique IPs many same-key posts in one file would trip the limit).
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

function location(res: Response): URL {
  return new URL(res.headers.get("location") ?? "", ORIGIN);
}

async function joinCount(): Promise<number> {
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM join_submissions",
  ).first<{ n: number }>();
  return row?.n ?? 0;
}

describe("POST /api/join", () => {
  beforeEach(async () => {
    turnstile(true);
    await clearJoins();
  });
  afterEach(clearJoins);

  it("accepts a valid submission: 303 to thanks + one D1 row", async () => {
    const res = await postJoin(joinBody());
    expect(res.status).toBe(303);
    expect(location(res).pathname).toBe("/join/thanks/");
    expect(await joinCount()).toBe(1);
  });

  it("stores only allowlisted commitments and the right count", async () => {
    const body = joinBody();
    body.append("commitments", "federal-investment");
    body.append("commitments", "council-90-days");
    body.append("commitments", "not-a-real-commitment");
    const res = await postJoin(body);
    expect(res.status).toBe(303);
    expect(location(res).pathname).toBe("/join/thanks/");

    const row = await env.DB.prepare("SELECT * FROM join_submissions").first<{
      name: string;
      email: string;
      organization: string | null;
      linkedin: string | null;
      commitments: string;
      commitment_count: number;
    }>();
    expect(row?.name).toBe("Ada Lovelace");
    expect(row?.email).toBe("ada@example.com");
    expect(JSON.parse(row?.commitments ?? "[]")).toEqual([
      "federal-investment",
      "council-90-days",
    ]);
    expect(row?.commitment_count).toBe(2);
  });

  it("strips CR/LF from single-line fields (MIME-header-injection guard)", async () => {
    const res = await postJoin(joinBody({ name: "Ada\r\nBcc: evil@example.com" }));
    expect(res.status).toBe(303);
    expect(location(res).pathname).toBe("/join/thanks/");
    const row = await env.DB.prepare("SELECT name FROM join_submissions").first<{ name: string }>();
    expect(row?.name).not.toContain("\n");
    expect(row?.name).not.toContain("\r");
  });

  it("accepts an empty optional LinkedIn", async () => {
    const res = await postJoin(joinBody({ linkedin: "" }));
    expect(res.status).toBe(303);
    expect(location(res).pathname).toBe("/join/thanks/");
    expect(await joinCount()).toBe(1);
  });

  it("rejects an invalid email: ?error=invalid, no row", async () => {
    const res = await postJoin(joinBody({ email: "not-an-email" }));
    expect(res.status).toBe(303);
    expect(location(res).pathname).toBe("/framework/");
    expect(location(res).searchParams.get("error")).toBe("invalid");
    expect(await joinCount()).toBe(0);
  });

  it("rejects an empty name: ?error=invalid, no row", async () => {
    const res = await postJoin(joinBody({ name: "   " }));
    expect(location(res).searchParams.get("error")).toBe("invalid");
    expect(await joinCount()).toBe(0);
  });

  it("rejects a non-LinkedIn URL: ?error=linkedin, no row", async () => {
    const res = await postJoin(joinBody({ linkedin: "https://example.com/ada" }));
    expect(location(res).searchParams.get("error")).toBe("linkedin");
    expect(await joinCount()).toBe(0);
  });

  it("treats a filled honeypot as a quiet success: thanks, no row", async () => {
    const res = await postJoin(joinBody({ website: "i-am-a-bot" }));
    expect(res.status).toBe(303);
    expect(location(res).pathname).toBe("/join/thanks/");
    expect(await joinCount()).toBe(0);
  });

  it("rejects an instant submit (speed gate): ?error=verification, no row", async () => {
    const res = await postJoin(joinBody({ ts: String(Date.now()) }));
    expect(location(res).pathname).toBe("/framework/");
    expect(location(res).searchParams.get("error")).toBe("verification");
    expect(await joinCount()).toBe(0);
  });

  it("rejects a failed Turnstile: ?error=verification, no row", async () => {
    turnstile(false);
    const res = await postJoin(joinBody());
    expect(location(res).searchParams.get("error")).toBe("verification");
    expect(await joinCount()).toBe(0);
  });

  it("rejects a missing Turnstile token: ?error=verification, no row", async () => {
    const res = await postJoin(joinBody({ "cf-turnstile-response": "" }));
    expect(location(res).searchParams.get("error")).toBe("verification");
    expect(await joinCount()).toBe(0);
  });

  it("defaults return_to to home when the field is absent", async () => {
    const body = joinBody({ email: "not-an-email" });
    body.delete("return_to");
    const res = await postJoin(body);
    expect(location(res).pathname).toBe("/");
    expect(location(res).searchParams.get("error")).toBe("invalid");
  });

  it("rejects an off-allowlist return_to and falls back to home", async () => {
    const res = await postJoin(joinBody({ email: "x", return_to: "https://evil.example/" }));
    expect(location(res).pathname).toBe("/");
    expect(location(res).searchParams.get("error")).toBe("invalid");
  });

  it("honors an allowlisted return_to of home", async () => {
    const res = await postJoin(joinBody({ email: "x", return_to: "/" }));
    expect(location(res).pathname).toBe("/");
    expect(location(res).searchParams.get("error")).toBe("invalid");
  });
});
