import { afterAll, afterEach, beforeAll } from "vitest";

import { server } from "./server";

// Intercept the Worker's outbound Turnstile siteverify call. We only *error* on
// an unmocked request to challenges.cloudflare.com (a test that reached the
// Turnstile step without registering a stub), and silently allow everything
// else, so MSW never trips over the pool's or D1's internal loopback traffic.
beforeAll(() =>
  server.listen({
    onUnhandledRequest(request, print) {
      if (new URL(request.url).hostname.endsWith("challenges.cloudflare.com")) {
        print.error();
      }
    },
  }),
);
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
