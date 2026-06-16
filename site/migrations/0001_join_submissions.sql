-- Join-form submissions: one row per movement join request, written by the
-- /api/join Worker (best-effort, alongside the notification email). Stores the
-- essentials plus the checked commitments as a JSON array of their scorecard
-- ids, so we can later report which commitments resonate. No IP address.
CREATE TABLE IF NOT EXISTS join_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  organization TEXT,
  linkedin TEXT,
  note TEXT,
  commitments TEXT NOT NULL,
  commitment_count INTEGER NOT NULL
);
