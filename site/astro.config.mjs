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

// Stub routes stay out of the sitemap until their tasks ship
// (tracker additionally waits on the election-law compliance read).
const SITEMAP_EXCLUDE = [
  "https://coloradoai.us/tracker/",
  "https://coloradoai.us/news/",
  "https://coloradoai.us/downloads/",
  "https://coloradoai.us/join/thanks/",
  "https://coloradoai.us/contact/thanks/",
  "https://coloradoai.us/press/thanks/",
  "https://coloradoai.us/feedback/thanks/",
];

export default defineConfig({
  site: "https://coloradoai.us",
  output: "static",
  trailingSlash: "always",
  vite: httpsConfig ? { server: { https: httpsConfig } } : {},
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
