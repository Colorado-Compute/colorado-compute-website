#!/usr/bin/env bash
# One-time local HTTPS setup for the dev preview, so Safari's HTTPS-Only mode
# is happy with localhost. Uses mkcert (brew install mkcert). The CA lives
# project-local in .certs/ca (gitignored).
set -euo pipefail
cd "$(dirname "$0")/.."

command -v mkcert >/dev/null || { echo "mkcert is required: brew install mkcert"; exit 1; }

mkdir -p .certs
export CAROOT="$PWD/.certs/ca"

# Trust the local CA (one macOS password prompt). If this step is skipped or
# fails, the preview still works over https with a one-time Safari warning.
mkcert -install || echo "CA trust step skipped; Safari will show a one-time certificate warning."

mkcert -cert-file .certs/localhost.pem -key-file .certs/localhost-key.pem localhost 127.0.0.1 ::1
echo "Done. npm run preview now serves https://localhost:8788"
