import { afterAll, afterEach, beforeAll } from "vitest";

import { server } from "./server";

// Intercept the Worker's outbound calls. We only *error* on an unmocked request
// to an upstream the Worker calls (Turnstile's challenges.cloudflare.com, and the
// One Tax lookup's Colorado GIS and Census geocoder hosts), so a test can never
// silently reach the real service. Everything else is allowed, so MSW never
// trips over the pool's or D1's internal loopback traffic.
const MOCKED_UPSTREAMS = ["challenges.cloudflare.com", "gis.colorado.gov", "geocoding.geo.census.gov"];
beforeAll(() =>
  server.listen({
    onUnhandledRequest(request, print) {
      const host = new URL(request.url).hostname;
      if (MOCKED_UPSTREAMS.some((h) => host.endsWith(h))) {
        print.error();
      }
    },
  }),
);
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
