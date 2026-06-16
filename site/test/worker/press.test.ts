import { exports } from "cloudflare:workers";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { server } from "./server";

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const ORIGIN = "https://coloradoai.us";

function turnstile(success: boolean): void {
  server.use(http.post(SITEVERIFY, () => HttpResponse.json({ success })));
}

function pressBody(overrides: Record<string, string> = {}): FormData {
  const fd = new FormData();
  fd.set("name", "Nellie Bly");
  fd.set("email", "nellie@example.com");
  fd.set("outlet", "The World");
  fd.set("message", "Requesting comment for a story.");
  fd.set("cf-turnstile-response", "dummy-token");
  for (const [key, value] of Object.entries(overrides)) fd.set(key, value);
  return fd;
}

// A fresh CF-Connecting-IP per request so each test gets its own rate-limit
// bucket (the Worker pool enforces the FORM_RATE_LIMIT binding locally).
let nextIp = 0;
async function postPress(body: FormData): Promise<Response> {
  return exports.default.fetch(
    new Request(`${ORIGIN}/api/press`, {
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

describe("POST /api/press", () => {
  beforeEach(() => turnstile(true));
  afterEach(() => server.resetHandlers());

  it("accepts a valid inquiry: 303 to thanks", async () => {
    const res = await postPress(pressBody());
    expect(res.status).toBe(303);
    expect(location(res).pathname).toBe("/press/thanks/");
  });

  it("accepts an empty optional outlet", async () => {
    const res = await postPress(pressBody({ outlet: "" }));
    expect(res.status).toBe(303);
    expect(location(res).pathname).toBe("/press/thanks/");
  });

  it("rejects an invalid email: ?error=invalid", async () => {
    const res = await postPress(pressBody({ email: "nope" }));
    expect(location(res).pathname).toBe("/press/");
    expect(location(res).searchParams.get("error")).toBe("invalid");
  });

  it.each(["name", "message"])(
    "rejects an empty required field %s: ?error=invalid",
    async (field) => {
      const res = await postPress(pressBody({ [field]: "   " }));
      expect(location(res).searchParams.get("error")).toBe("invalid");
    },
  );

  it("treats a filled honeypot as a quiet success: thanks", async () => {
    const res = await postPress(pressBody({ website: "bot" }));
    expect(res.status).toBe(303);
    expect(location(res).pathname).toBe("/press/thanks/");
  });

  it("rejects an instant submit (speed gate): ?error=verification", async () => {
    const res = await postPress(pressBody({ ts: String(Date.now()) }));
    expect(location(res).searchParams.get("error")).toBe("verification");
  });

  it("rejects a failed Turnstile: ?error=verification", async () => {
    turnstile(false);
    const res = await postPress(pressBody());
    expect(location(res).searchParams.get("error")).toBe("verification");
  });
});
