-- Time tracking per client (audit roadmap PR 14). One row per stretch of work; a running timer is a row with started_at set and
-- minutes 0 until it is stopped. At most one running timer per person.
CREATE TABLE time_entries (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id  INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
  task_id    INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
  minutes    INTEGER NOT NULL DEFAULT 0 CHECK (minutes >= 0 AND minutes <= 1440),
  day        TEXT NOT NULL,                  -- Asia/Jakarta calendar day, YYYY-MM-DD
  note       TEXT NOT NULL DEFAULT '',
  started_at TEXT,                           -- set while the timer runs
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX idx_time_running ON time_entries (user_id) WHERE started_at IS NOT NULL;
CREATE INDEX idx_time_task ON time_entries (task_id);
CREATE INDEX idx_time_client_day ON time_entries (client_id, day);
