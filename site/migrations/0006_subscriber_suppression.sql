-- Suppression write-back for the bulk-email program. The Resend webhook
-- (POST /api/resend-webhook) flips a subscriber to 'bounced' on a Permanent (hard)
-- bounce and to 'complained' on a spam complaint. Because the send selection only
-- picks status='subscribed' (see sendCampaignBatch in worker/index.ts), this makes
-- it structurally impossible to re-mail a known-bad address in ANY future campaign.
--
-- Soft (Transient/Undetermined) bounces are NOT suppressed on the first hit (they
-- are often a full mailbox, greylisting, or a momentary block). Instead they are
-- counted: campaign_events.bounce_type records the Resend bounce type per event, so
-- a subscriber is suppressed only after 3 DISTINCT soft-bounce events. Counting the
-- event log (deduped by Svix event_id) keeps the threshold idempotent under webhook
-- retries, unlike a mutable counter.
--
-- subscribers.suppressed_at  when a bounce/complaint suppressed them (audit; NULL otherwise).
-- subscribers.bounce_reason  the bounce subType[: message], 'spam complaint', or 'soft bounce xN' (audit).
-- campaign_events.bounce_type  the Resend bounce type ("Permanent"|"Transient"|"Undetermined"); NULL for non-bounce events.
--
-- ADD COLUMN is unguarded: SQLite has no "ADD COLUMN IF NOT EXISTS", D1 applies each
-- migration exactly once, and the in-memory test D1 starts fresh, so this runs once
-- per database. (On the live DB, apply only un-applied migrations; these columns do
-- not yet exist there. campaign_events comes from 0005, applied first.)
ALTER TABLE subscribers ADD COLUMN suppressed_at TEXT;
ALTER TABLE subscribers ADD COLUMN bounce_reason TEXT;
ALTER TABLE campaign_events ADD COLUMN bounce_type TEXT;

-- Speed the status-filtered send selection / per-status counts, and the per-address
-- soft-bounce count (which scans an address's bounce events across campaigns).
CREATE INDEX IF NOT EXISTS idx_subscribers_status ON subscribers (status);
CREATE INDEX IF NOT EXISTS idx_campaign_events_email ON campaign_events (email);
