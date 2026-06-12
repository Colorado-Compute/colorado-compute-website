// Local preview launcher. Serves the built site plus the /api/join Worker via
// wrangler dev, over HTTPS when local certs exist (Safari's HTTPS-Only mode
// blocks plain-http localhost). Generate certs once with:
//   npm run setup:https
// Falls back to plain http if no certs are present.

import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cert = join(siteRoot, ".certs", "localhost.pem");
const key = join(siteRoot, ".certs", "localhost-key.pem");

const args = ["wrangler", "dev", "--port", "8788"];
if (existsSync(cert) && existsSync(key)) {
  args.push("--local-protocol", "https", "--https-cert-path", cert, "--https-key-path", key);
  console.log("Serving the preview at https://localhost:8788 (local TLS certs found).");
} else {
  console.log("No local TLS certs found (.certs/); serving plain http://localhost:8788.");
  console.log("Safari with HTTPS-Only mode blocks plain-http localhost; run `npm run setup:https` once.");
}

const child = spawn("npx", args, { cwd: siteRoot, stdio: "inherit" });
child.on("exit", (code) => process.exit(code ?? 0));
