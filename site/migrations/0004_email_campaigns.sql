-- Bulk-email program tables for the subscriber campaigns (distinct from the
-- form-notification emails). Two tables:
--
-- subscribers: the opted-in audience (~18k rows, loaded out-of-band from the
-- gitignored local/email_lists/ seed). Created here with IF NOT EXISTS so a
-- fresh environment and the in-memory test D1 have it; it is a no-op against the
-- live database, where the table already exists with this exact shape. No IP is
-- stored. unsub_token is a per-person, unguessable id used for one-click
-- unsubscribe (RFC 8058).
--
-- campaign_sends: one row per (campaign, recipient). The composite primary key
-- is the idempotency backbone: a recipient already recorded for a campaign is
-- skipped on the next batch, so the send is safely resumable and a double-send
-- is impossible. status is 'sent' or 'failed'.
CREATE TABLE IF NOT EXISTS subscribers (
  email TEXT PRIMARY KEY,
  first_name TEXT DEFAULT '',
  last_name TEXT DEFAULT '',
  source_lists TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'subscribed',
  unsub_token TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  unsubscribed_at TEXT
);

CREATE TABLE IF NOT EXISTS campaign_sends (
  campaign_id TEXT NOT NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL,
  sent_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (campaign_id, email)
);

-- Fast "is this subscriber still subscribed?" lookup by token for unsubscribe.
CREATE INDEX IF NOT EXISTS idx_subscribers_unsub_token ON subscribers (unsub_token);
