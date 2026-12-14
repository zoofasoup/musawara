-- SOP templates per service (audit roadmap PR 15). A template is a page of kind 'template' (company-wide, no client) whose document is
-- copied into each new project, plus default tasks with a due date relative to the project's start.
ALTER TABLE pages ADD COLUMN duration_days INTEGER;
CREATE TABLE template_tasks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  page_id     INTEGER NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  offset_days INTEGER NOT NULL DEFAULT 0 CHECK (offset_days >= 0 AND offset_days <= 730),
  position    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_template_tasks_page ON template_tasks (page_id, position);
