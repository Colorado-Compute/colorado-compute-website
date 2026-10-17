# build_notifier

A standalone Cloudflare Worker that emails **paul@coloradoai.us** when a Workers
build fails or is canceled. It is the deploy safety net for `coloradoai-us`:
Cloudflare has no dashboard toggle for build-failure alerts, so the only
supported path is Queues Event Subscriptions plus a small consumer Worker (this
one). Adapted from Cloudflare's
[workers-builds-notifications-template](https://github.com/cloudflare/templates/tree/main/workers-builds-notifications-template),
with the Slack destination swapped for Cloudflare Email Sending.

## Why a separate Worker

A safety net must not share fate with the thing it watches. If the build-alert
code lived inside `coloradoai-us`, a broken deploy could also break the alert.
Keeping the notifier standalone (and deployed by hand, not through Workers
Builds) means a failed `coloradoai-us` build always reaches an alerting Worker
that is still running its last good version.

## How it works

```
Workers Builds  --event-->  Queue  --consume-->  build_notifier  --send-->  paul@coloradoai.us
(coloradoai-us)             (coloradoai-builds-events)            (Cloudflare Email Sending)
```

1. Workers Builds publishes a `cf.workersBuilds.worker.build.*` event to the
   queue (via an Event Subscription).
2. This Worker's `queue()` handler reads each event. It emails on **failures and
   cancellations only**; success, started, and queued events are acknowledged
   silently, so a clean push to `main` never lands in the inbox.
3. For a failure it calls the Cloudflare API once to fetch the build logs and
   quotes the inline error. Branch, commit SHA, author, and commit message come
   straight from the event payload, so they need no API call.

## What an alert contains

- Status banner: **Build failed** (terracotta) or **Build canceled** (gold).
- Worker name, branch, short commit SHA (linked to the GitHub commit), commit
  message, author, and finish time.
- For failures: the extracted inline error in a monospace block.
- A "View build logs" button to the Cloudflare dashboard build page.

## Prerequisites

- **Workers Paid plan** (required for Queues). Already active on the business
  account.
- **email.coloradoai.us onboarded to Cloudflare Email Sending.** Already done
  (the JOIN-form notifications use the same mechanism), so sends from
  `builds@email.coloradoai.us` to `paul@coloradoai.us` work without extra setup.

---

## Setup runbook

Run these once, from this directory, signed in to the business account
(`wrangler login`, or an account-scoped `CLOUDFLARE_API_TOKEN` in the
environment). The queue must exist **before** the Worker is deployed, because the
consumer config references it.

### 1. Create the queue

```bash
npx wrangler queues create coloradoai-builds-events
```

The name must match `queues.consumers[0].queue` in `wrangler.jsonc`.

### 2. Install and deploy the Worker

```bash
npm install
npx wrangler deploy
```

The Worker runs fine before the secret in step 3 is set; it just falls back to
"No logs available" until the API token is present.

### 3. Set the API token secret

The inline error needs a read-only Cloudflare API token.

1. Create a custom token at
   [dash.cloudflare.com/profile/api-tokens](https://dash.cloudflare.com/profile/api-tokens)
   with exactly: **Workers Builds Configuration: Read** and **Workers Scripts:
   Read**.
2. Store it on the Worker:

   ```bash
   npx wrangler secret put CLOUDFLARE_API_TOKEN
   ```

   If this account refuses the plain `secret put` on a Worker (it has done so for
   versioned-deploy Workers), use `npx wrangler versions secret put
   CLOUDFLARE_API_TOKEN` and then `npx wrangler deploy`.

### 4. Subscribe the queue to Workers Builds events

**Dashboard (recommended for scoping):** Queues → `coloradoai-builds-events` →
**Subscriptions** → **Subscribe to events** → source **Workers Builds** →
select events **Build failed** and **Build canceled** → Subscribe. The dashboard
also lets you scope the subscription to a single Worker if you want
`coloradoai-us` only.

**CLI:**

```bash
npx wrangler queues subscription create coloradoai-builds-events \
  --source workersBuilds.worker \
  --events build.failed,build.canceled
```

> An account-wide subscription covers every Worker's builds, which is harmless
> (you mostly have one). To limit it to `coloradoai-us`, scope it in the
> dashboard. Subscribing to `build.succeeded` too would add a success email per
> deploy; this notifier renders those silently, so leave it off unless you also
> flip the policy in `src/notify.ts`.

### 5. Test it

Trigger a failing build (push a commit that breaks the `coloradoai-us` build, or
use **Retry build** on a previously failed build in the dashboard). An email
should arrive at paul@coloradoai.us within seconds. Watch live logs with:

```bash
npx wrangler tail
```

---

## Configuration

| Setting | Where | Default |
| --- | --- | --- |
| `NOTIFY_EMAIL` | `wrangler.jsonc` var | `paul@coloradoai.us` |
| `NOTIFY_FROM` | `wrangler.jsonc` var | `builds@email.coloradoai.us` |
| `NOTIFY_FROM_NAME` | `wrangler.jsonc` var | `Colorado Compute Builds` |
| `CLOUDFLARE_API_TOKEN` | Worker **secret** | (set in step 3) |
| Queue name | `wrangler.jsonc` consumer | `coloradoai-builds-events` |
| Events that email | `src/notify.ts` policy | failures + cancellations |

`NOTIFY_FROM` must stay within the onboarded sending domain
(`email.coloradoai.us`) and match `send_email[0].allowed_sender_addresses`.

## Develop and test

```bash
npm test          # vitest, plain node, no account needed
npm run typecheck # tsc --noEmit
npm run dev       # wrangler dev (needs .dev.vars; see .dev.vars.example)
```

The logic (parsing, rendering, the notify decision) is pure and unit-tested with
the side effects injected. The only runtime-bound file is `src/send.ts`, which
hands a MIME message to the Email Sending binding exactly like the site Worker's
JOIN path; it is validated by `npx wrangler deploy --dry-run`.

## Maintenance

This Worker changes rarely and is deployed by hand: edit, `npm test`, then
`npx wrangler deploy`. It is intentionally **not** connected to Workers Builds,
so its own lifecycle stays independent of the CI pipeline it watches.

## File map

| File | Role |
| --- | --- |
| `src/index.ts` | Queue consumer entry; acks on success, retries on send failure |
| `src/notify.ts` | Decision logic (what to notify on), side effects injected |
| `src/format.ts` | Renders the brand-aligned subject, text, and HTML |
| `src/helpers.ts` | Pure parsing: status, author, commit/dashboard URLs, error extraction |
| `src/api.ts` | Fetches build logs from the Cloudflare API |
| `src/send.ts` | The Email Sending adapter (the only runtime-bound module) |
| `src/types.ts` | Event, env, and message types |
| `test/` | Plain-node vitest specs |
