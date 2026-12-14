-- Big projects ("mother projects") per brand. Content cards and tasks hang under one project through project_id; progress and
-- status are always computed from those children (worker/lib/projects.ts), never stored. Only additive, nullable changes.
CREATE TABLE projects (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id       INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  start_date      TEXT NOT NULL,                 -- Asia/Jakarta calendar days, YYYY-MM-DD
  end_date        TEXT NOT NULL,
  owner_user_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  status_override TEXT CHECK (status_override IS NULL OR status_override IN ('paused','done','cancelled')),
  notes           TEXT NOT NULL DEFAULT '',
  created_by      INTEGER,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (end_date >= start_date)
);
CREATE INDEX idx_projects_client ON projects (client_id, end_date);

ALTER TABLE content_plans ADD COLUMN project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL;
ALTER TABLE tasks ADD COLUMN project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL;
ALTER TABLE tasks ADD COLUMN owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
-- Link existing free-text assignees to a team member only when exactly one has that name.
UPDATE tasks SET owner_user_id = (SELECT id FROM users WHERE role = 'admin' AND lower(name) = lower(trim(tasks.assignee)))
 WHERE assignee IS NOT NULL AND (SELECT COUNT(*) FROM users WHERE role = 'admin' AND lower(name) = lower(trim(tasks.assignee))) = 1;
