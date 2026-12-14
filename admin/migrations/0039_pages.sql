-- Pages and documents for the project workspace (audit roadmap PR 1). Only new tables: nothing existing changes.
-- A project gets one page (kind='project') whose document holds the Plate JSON; tasks and cards keep their own tables.
CREATE TABLE pages (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  parent_id     INTEGER REFERENCES pages(id) ON DELETE CASCADE,
  kind          TEXT NOT NULL DEFAULT 'page' CHECK (kind IN ('page','project','database','template')),
  title         TEXT NOT NULL DEFAULT '',
  icon          TEXT,
  client_id     INTEGER REFERENCES clients(id) ON DELETE CASCADE,
  project_id    INTEGER REFERENCES projects(id) ON DELETE CASCADE,
  position      INTEGER NOT NULL DEFAULT 0,
  is_template   INTEGER NOT NULL DEFAULT 0,
  template_kind TEXT CHECK (template_kind IS NULL OR template_kind IN ('ads','content','onboarding')),
  created_by    INTEGER,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  archived_at   TEXT
);
CREATE UNIQUE INDEX idx_pages_project ON pages (project_id) WHERE project_id IS NOT NULL AND kind = 'project';
CREATE INDEX idx_pages_client ON pages (client_id, kind);

-- One document per page: Plate value as JSON text. `version` goes up on every save (stale saves are refused).
CREATE TABLE documents (
  page_id    INTEGER PRIMARY KEY REFERENCES pages(id) ON DELETE CASCADE,
  task_id    INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
  card_id    INTEGER REFERENCES content_plans(id) ON DELETE SET NULL,
  body_json  TEXT NOT NULL DEFAULT '[]',
  version    INTEGER NOT NULL DEFAULT 1,
  updated_by INTEGER,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX idx_documents_task ON documents (task_id) WHERE task_id IS NOT NULL;
CREATE UNIQUE INDEX idx_documents_card ON documents (card_id) WHERE card_id IS NOT NULL;

-- Snapshot of a document, at most one every 10 minutes while it is being edited.
CREATE TABLE page_versions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  page_id    INTEGER NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  body_json  TEXT NOT NULL,
  created_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_page_versions_page ON page_versions (page_id, id);

-- A database block on a page: a live view over the project's tasks or cards (source) with saved views (PR 4, 5, 7).
CREATE TABLE databases (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  page_id INTEGER NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  source  TEXT NOT NULL CHECK (source IN ('tasks','content_plans','custom')),
  title   TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX idx_databases_source ON databases (page_id, source) WHERE source <> 'custom';

CREATE TABLE views (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  database_id INTEGER NOT NULL REFERENCES databases(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('table','board','calendar','timeline','list')),
  config_json TEXT NOT NULL DEFAULT '{}',
  position    INTEGER NOT NULL DEFAULT 0,
  created_by  INTEGER,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_views_database ON views (database_id, position);
