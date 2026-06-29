-- Per-recipient delivery/engagement events for the bulk campaigns, ingested from
-- Resend webhooks (POST /api/resend-webhook). One row per Resend event delivery,
-- keyed on the Svix message id so webhook retries are idempotent. Complements
-- campaign_sends (which records OUR side of the send): this records what Resend
-- reports back -- delivered, bounced, complained, opened, clicked, etc. Created
-- with IF NOT EXISTS so the live DB, a fresh env, and the in-memory test D1 all
-- converge on the same shape.
--
-- event_id    the Svix `svix-id` header (unique per event delivery -> idempotent).
-- event_type  the Resend type minus the "email." prefix (delivered, bounced, ...).
-- occurred_at the event time reported by Resend (ISO 8601), not our receive time.
-- link_url    the clicked link, for email.clicked events only; NULL otherwise.
-- meta        reserved for future per-event JSON; NULL for now (no IP/UA stored).
CREATE TABLE IF NOT EXISTS campaign_events (
  event_id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL,
  email TEXT NOT NULL,
  event_type TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  link_url TEXT,
  meta TEXT,
  received_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Aggregate-by-event-type per campaign (delivered/bounced/opened counts) and
-- per-recipient lookups (who opened/clicked) for the stats endpoint.
CREATE INDEX IF NOT EXISTS idx_campaign_events_campaign_type ON campaign_events (campaign_id, event_type);
CREATE INDEX IF NOT EXISTS idx_campaign_events_campaign_email ON campaign_events (campaign_id, email);
