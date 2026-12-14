-- @mentions in pages (audit roadmap PR 8): one unseen row per person per page; My tasks lists them until the person opens or dismisses.
CREATE TABLE mentions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  page_id    INTEGER NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  seen_at    TEXT
);
CREATE UNIQUE INDEX idx_mentions_unseen ON mentions (page_id, user_id) WHERE seen_at IS NULL;
CREATE INDEX idx_mentions_user ON mentions (user_id, seen_at);
