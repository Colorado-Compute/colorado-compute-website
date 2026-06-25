-- Content-Security-Policy violation reports, deduplicated by signature so the
-- row count stays bounded (proportional to distinct violation TYPES, not raw
-- report volume; a single misconfiguration can otherwise fire thousands of
-- reports). Stores no PII: blocked_uri is normalized to scheme+host and
-- document_uri to its path only (see worker/lib/csp.ts), so query strings that
-- could carry identifiers are never written.
--
-- Written best-effort and rate-limited by the Worker's /api/csp-report handler;
-- summarized weekly by the Worker's scheduled() digest, which emails only when a
-- NEW violation type appeared in the last 7 days.
CREATE TABLE IF NOT EXISTS csp_reports (
  signature TEXT PRIMARY KEY,
  directive TEXT NOT NULL,
  blocked_uri TEXT NOT NULL,
  document_uri TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 1,
  first_seen TEXT NOT NULL,
  last_seen TEXT NOT NULL
);

-- The weekly digest selects rows whose first_seen falls in the last 7 days.
CREATE INDEX IF NOT EXISTS idx_csp_reports_first_seen ON csp_reports (first_seen);
