import { exports } from "cloudflare:workers";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { server } from "./server";

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const ORIGIN = "https://coloradoai.us";

function turnstile(success: boolean): void {
  server.use(http.post(SITEVERIFY, () => HttpResponse.json({ success })));
}

function contactBody(overrides: Record<string, string> = {}): FormData {
  const fd = new FormData();
  fd.set("name", "Grace Hopper");
  fd.set("email", "grace@example.com");
  fd.set("subject", "Hello");
  fd.set("message", "I would like to learn more.");
  fd.set("cf-turnstile-response", "dummy-token");
  for (const [key, value] of Object.entries(overrides)) fd.set(key, value);
  return fd;
}

// A fresh CF-Connecting-IP per request so each test gets its own rate-limit
// bucket (the Worker pool enforces the FORM_RATE_LIMIT binding locally).
let nextIp = 0;
async function postContact(body: FormData): Promise<Response> {
  return exports.default.fetch(
    new Request(`${ORIGIN}/api/contact`, {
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

describe("POST /api/contact", () => {
  beforeEach(() => turnstile(true));
  afterEach(() => server.resetHandlers());

  it("accepts a valid message: 303 to thanks", async () => {
    const res = await postContact(contactBody());
    expect(res.status).toBe(303);
    expect(location(res).pathname).toBe("/contact/thanks/");
  });

  it("rejects an invalid email: ?error=invalid", async () => {
    const res = await postContact(contactBody({ email: "nope" }));
    expect(location(res).pathname).toBe("/contact/");
    expect(location(res).searchParams.get("error")).toBe("invalid");
  });

  it.each(["name", "subject", "message"])(
    "rejects an empty required field %s: ?error=invalid",
    async (field) => {
      const res = await postContact(contactBody({ [field]: "   " }));
      expect(location(res).searchParams.get("error")).toBe("invalid");
    },
  );

  it("treats a filled honeypot as a quiet success: thanks", async () => {
    const res = await postContact(contactBody({ website: "bot" }));
    expect(res.status).toBe(303);
    expect(location(res).pathname).toBe("/contact/thanks/");
  });

  it("rejects an instant submit (speed gate): ?error=verification", async () => {
    const res = await postContact(contactBody({ ts: String(Date.now()) }));
    expect(location(res).searchParams.get("error")).toBe("verification");
  });

  it("rejects a failed Turnstile: ?error=verification", async () => {
    turnstile(false);
    const res = await postContact(contactBody());
    expect(location(res).searchParams.get("error")).toBe("verification");
  });
});
