// @ts-check
import { existsSync, readFileSync } from "node:fs";
import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";

// Serve the dev server over HTTPS when local certs exist (Safari's HTTPS-Only
// mode blocks plain-http localhost). Generate once with: npm run setup:https
const httpsConfig =
  existsSync("./.certs/localhost.pem") && existsSync("./.certs/localhost-key.pem")
    ? { cert: readFileSync("./.certs/localhost.pem"), key: readFileSync("./.certs/localhost-key.pem") }
    : undefined;

// Force every Astro-hoisted <script> to emit as an external /_astro/*.js file
// instead of being inlined into the page HTML. By default Astro inlines a
// hoisted script when its bundled chunk is import-free and small (under Vite's
// 4096-byte assetsInlineLimit), which is most of our island scripts (the header
// nav toggle, the assistant, the form helpers). An inline <script> would be
// silently blocked in the browser by the site's strict, enforced
// Content-Security-Policy `script-src 'self'` (no 'unsafe-inline'; see
// worker/lib/security-headers.ts).
// assetsInlineLimit accepts a predicate: returning false for the .js script
// chunks keeps them external, while returning undefined for everything else
// preserves Vite's default data-URI inlining for small non-script assets.
const assetsInlineLimit = (/** @type {string} */ filePath) =>
  filePath.endsWith(".js") ? false : undefined;

// Stub routes and redirect aliases stay out of the sitemap. The general-election
// scorecard lives at /election/ (indexed, live 2026-09-20) and the June 30
// primary scorecard stays indexed at /primary/ as the record; the /tracker/ and
// /candidates/ aliases redirect to /election/, so those stubs are excluded.
const SITEMAP_EXCLUDE = [
  "https://coloradocompute.org/news/",
  "https://coloradocompute.org/downloads/",
  "https://coloradocompute.org/join/thanks/",
  "https://coloradocompute.org/contact/thanks/",
  "https://coloradocompute.org/press/thanks/",
  "https://coloradocompute.org/feedback/thanks/",
  // Internal, Cloudflare-Access-gated, noindex dashboard: keep it out of the sitemap.
  "https://coloradocompute.org/internal/campaign/",
];

export default defineConfig({
  site: "https://coloradocompute.org",
  output: "static",
  // /pledges/ is not its own page; the pledges live on the framework page. The
  // redirect gives the path a real destination so the assistant can point visitors
  // there (and anyone who types it lands somewhere) instead of a 404. /tracker/
  // is the candidate scorecard's original slug and /candidates/ the plain-language
  // alias; both point at the live general-election scorecard (/election/, since
  // 2026-09-20; the primary record stays at /primary/). /gpus is the short link
  // on the demo slide for the GPU poster, a static file in public/build/gpus/
  // (copied by hand from crusoe/ in colorado-compute-generators with
  // scripts/sync-comfyui.mjs, through npm run sync:generators).
  redirects: {
    "/pledges": "/framework/",
    "/tracker": "/election/",
    "/candidates": "/election/",
    "/gpus": "/build/gpus/",
  },
  trailingSlash: "always",
  vite: {
    // Default cache location (node_modules/.vite). VITE_CACHE_DIR overrides it
    // for environments where that path is not writable; unset in normal use.
    ...(process.env.VITE_CACHE_DIR ? { cacheDir: process.env.VITE_CACHE_DIR } : {}),
    build: { assetsInlineLimit },
    ...(httpsConfig ? { server: { https: httpsConfig } } : {}),
  },
  integrations: [
    sitemap({
      filter: (page) => !SITEMAP_EXCLUDE.includes(page),
    }),
  ],
  fonts: [
    {
      provider: fontProviders.local(),
      name: "IBM Plex Serif",
      cssVariable: "--font-display",
      fallbacks: ["Georgia", "Cambria", "serif"],
      options: {
        variants: [
          { weight: 400, style: "normal", src: ["./src/assets/fonts/IBMPlexSerif-Regular.ttf"] },
          { weight: 700, style: "normal", src: ["./src/assets/fonts/IBMPlexSerif-Bold.ttf"] },
          { weight: 400, style: "italic", src: ["./src/assets/fonts/IBMPlexSerif-Italic.ttf"] },
          { weight: 700, style: "italic", src: ["./src/assets/fonts/IBMPlexSerif-BoldItalic.ttf"] },
        ],
      },
    },
    {
      provider: fontProviders.local(),
      name: "Work Sans",
      cssVariable: "--font-body",
      fallbacks: ["system-ui", "Segoe UI", "Helvetica Neue", "Arial", "sans-serif"],
      options: {
        variants: [
          { weight: 400, style: "normal", src: ["./src/assets/fonts/WorkSans-Regular.ttf"] },
          { weight: 700, style: "normal", src: ["./src/assets/fonts/WorkSans-Bold.ttf"] },
          { weight: 400, style: "italic", src: ["./src/assets/fonts/WorkSans-Italic.ttf"] },
          { weight: 700, style: "italic", src: ["./src/assets/fonts/WorkSans-BoldItalic.ttf"] },
        ],
      },
    },
    {
      provider: fontProviders.local(),
      name: "JetBrains Mono",
      cssVariable: "--font-mono",
      fallbacks: ["SF Mono", "Consolas", "Liberation Mono", "monospace"],
      options: {
        variants: [
          { weight: 400, style: "normal", src: ["./src/assets/fonts/JetBrainsMono-Regular.ttf"] },
          { weight: 700, style: "normal", src: ["./src/assets/fonts/JetBrainsMono-Bold.ttf"] },
        ],
      },
    },
  ],
});
