import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

const ORIGIN = "https://coloradoai.us";

async function get(path: string): Promise<Response> {
  return exports.default.fetch(
    new Request(`${ORIGIN}${path}`, { method: "GET", redirect: "manual" }),
  );
}

describe("Worker routing", () => {
  it.each([
    "/api/join",
    "/api/contact",
    "/api/press",
    "/api/feedback",
    "/api/chat",
    "/api/campaign/send",
    "/api/resend-webhook",
  ])(
    "returns 405 with Allow: POST for GET %s",
    async (path) => {
      const res = await get(path);
      expect(res.status).toBe(405);
      expect(res.headers.get("Allow")).toBe("POST");
    },
  );

  it("falls through to assets for a non-API path (no method guard)", async () => {
    // With no built dist/ the assets binding 404s, but the point is the Worker
    // did not method-guard it (405), it handed off to ASSETS.
    const res = await get("/some-unknown-page/");
    expect(res.status).not.toBe(405);
  });
});
