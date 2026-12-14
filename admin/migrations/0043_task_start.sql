-- Optional start date on a task, so the project timeline can draw a bar from start to due date (audit roadmap PR 18).
ALTER TABLE tasks ADD COLUMN start_date TEXT;
