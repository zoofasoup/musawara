-- Automation flows that wait for the person to write back. Meta allows ONE private reply (DM) per comment; further DMs to that
-- person only work after they message the account (24 hour window). So a comment flow with several messages sends the first,
-- stores where it stopped here, and processEvent continues from next_step when their DM arrives. Only ids and counters are kept,
-- never message text. A row is cleared when used, replaced by a newer run of the same automation for the same person, or ignored
-- and removed once expired.
CREATE TABLE IF NOT EXISTS automation_pending (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  automation_id INTEGER NOT NULL REFERENCES automations(id) ON DELETE CASCADE,
  sender_ref    TEXT NOT NULL,              -- the person's platform-scoped id
  next_step     INTEGER NOT NULL,           -- index into the automation's steps to resume at
  asks          INTEGER NOT NULL DEFAULT 0, -- how many times the follow request at next_step was already sent (cap 2)
  page_id       TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at    TEXT NOT NULL,              -- created_at + 24h, as SQLite UTC text
  UNIQUE (automation_id, sender_ref)
);
CREATE INDEX IF NOT EXISTS idx_automation_pending_sender ON automation_pending (sender_ref, expires_at);
CREATE INDEX IF NOT EXISTS idx_automation_pending_expiry ON automation_pending (expires_at);

-- Marks a run that continued a waiting flow because of the person's DM (so a redelivery of that DM never also starts a fresh flow).
ALTER TABLE automation_runs ADD COLUMN continued INTEGER NOT NULL DEFAULT 0;
