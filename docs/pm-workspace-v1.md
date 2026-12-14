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

| 14 | b4ff322 | Time tracking: timer or typed minutes on a task, totals per task and project (0041) |
| 15 | 5988f95 | SOP templates: save a project as a template (Owner), start a project from one (0042) |
| 10 | 0a09ada | Calendar view of project tasks, drag to change the due date |
| 17 | a34e5b7 | Content card: Request approval opens the new-request form prefilled |
| 16 | c890c9a | "Spend & results" block on the project page (a normal block, not an editor element) |
| 18 | next commit | Timeline view: bars from task start to due date, drag a bar to shift both (0043) |
| 19 | 0950490 | `npm run audit:pages` (playwright-core as a dev dependency) |

Not done on purpose: PR 11–13 (states, language, 44px targets) overlap with another session's page polish; PR 18 (timeline) is built on a new optional task start date (migration 0043).

Deploy order (hard constraint): D1 backup, apply 0039 to 0043 to the remote database, deploy the Worker, then the SPA. `POST /api/admin/pages/backfill` (Owner) creates a page for every project; a project page is also created on first visit.

Not built: full-page task route `/projects/:id/t/:taskId` (the task sheet is the peek), calendar and timeline views, comments, history UI, realtime. Roadmap numbers 10–19 are untouched.
