# PM workspace v1 (audit roadmap PR 1–9), 14 Dec 2026

Built on `feat/platform`, one commit per PR, nothing pushed, nothing deployed.

| PR | Commit | What |
|---|---|---|
| 1 | 8294ce8 | Migration 0039 (pages, documents, page_versions, databases, views); project page backfill; versioned document save |
| 2+3 | e533dfc | Lazy Plate block editor on the project page; autosave; notes copied to `projects.notes` for rollback |
| 4+5 | 3a06432 | Project tasks as Table (Enter adds a task, inline status/owner/due) and draggable Board |
| 6 | 431bb82 | Task sheet holds a body page (notes, to-dos) per task |
| 9 | 1840f2a | Cmd+K search (clients, projects, tasks, content), scoped by role and brand |
| 7 | 21ccd59 | Search, filter, sort, group and saved views per project |
| 8 | 6aac70c | @mentions in pages; the person sees them in My tasks |

Deploy order (hard constraint): D1 backup, apply 0039 and 0040 to the remote database, deploy the Worker, then the SPA. `POST /api/admin/pages/backfill` (Owner) creates a page for every project; a project page is also created on first visit.

Not built: full-page task route `/projects/:id/t/:taskId` (the task sheet is the peek), calendar and timeline views, comments, history UI, realtime. Roadmap numbers 10–19 are untouched.
