-- ColorAIdo chat logs: one row per turn (a visitor question and its reply),
-- written by the /api/chat Worker (best-effort, never blocking the reply). Turns
-- of one conversation share a client-generated session_id. mode is 'share' (the
-- default, identity captured only if the visitor fills name/email) or
-- 'anonymous' (no name, no email). No IP address is ever stored, in either mode.
-- Share-mode contacts are also added to join_submissions (the movement list),
-- deduped by email, by the same Worker.
--
-- Retention: no automatic deletion; kept until cleared. Purge all chat logs:
--   npx wrangler d1 execute coloradoai-join --command "DELETE FROM chat_logs;" [--local | --remote]
-- Delete one person's chat records on request (a removal also needs a matching
-- delete from join_submissions if they were added there):
--   npx wrangler d1 execute coloradoai-join --command "DELETE FROM chat_logs WHERE email = 'person@example.com';" [--local | --remote]
CREATE TABLE IF NOT EXISTS chat_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  session_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  name TEXT,
  email TEXT,
  question TEXT NOT NULL,
  reply TEXT NOT NULL
);
