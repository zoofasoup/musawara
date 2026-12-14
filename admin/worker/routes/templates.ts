// SOP templates per service (audit roadmap PR 15). Mounted at /api/admin/templates behind the "content" feature.
// Anyone with content can start a project from a template; making or deleting one is Owner work. A template is made from an existing
// project: its page text and its tasks (due dates become "days after the start").

import { Hono } from "hono";
import type { Env, Vars } from "../types";
import { canReachClient } from "../middleware";
import { addDays } from "../lib/dates";
import { isYmd } from "../lib/planning";
import { ensureProjectPage } from "../lib/pages";

const templates = new Hono<{ Bindings: Env; Variables: Vars }>();
const KINDS = ["ads", "content", "onboarding"] as const;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

templates.get("/", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT g.id, g.title, g.template_kind, g.duration_days, (SELECT COUNT(*) FROM template_tasks t WHERE t.page_id=g.id) AS task_count
     FROM pages g WHERE g.kind='template' AND g.archived_at IS NULL ORDER BY g.title`
  ).all();
  return c.json({ templates: results });
});

/** Owner: { project_id, title, template_kind } makes a template out of a project. */
templates.post("/from-project", async (c) => {
  if (c.get("user").staff_role !== "owner") return c.json({ error: "Only an Owner makes templates." }, 403);
  const b: any = await c.req.json().catch(() => null);
  const title = typeof b?.title === "string" ? b.title.trim().slice(0, 120) : "";
  if (!title) return c.json({ error: "Give the template a name." }, 400);
  if (!(KINDS as readonly unknown[]).includes(b?.template_kind)) return c.json({ error: "Pick a service: ads, content or onboarding." }, 400);
  const p = Number.isInteger(b?.project_id) ? await c.env.DB.prepare("SELECT id, start_date, end_date FROM projects WHERE id=?").bind(b.project_id).first<{ id: number; start_date: string; end_date: string }>() : null;
  if (!p) return c.json({ error: "Project not found" }, 404);
  const pageId = (await ensureProjectPage(c.env.DB, p.id, c.get("user").id))!;
  const doc = await c.env.DB.prepare("SELECT body_json FROM documents WHERE page_id=?").bind(pageId).first<{ body_json: string }>();
  const made = await c.env.DB.prepare("INSERT INTO pages (kind, title, is_template, template_kind, duration_days, created_by) VALUES ('template', ?, 1, ?, ?, ?) RETURNING id")
    .bind(title, b.template_kind, Math.max(0, daysBetween(p.start_date, p.end_date)), c.get("user").id).first<{ id: number }>();
  await c.env.DB.prepare("INSERT INTO documents (page_id, body_json) VALUES (?, ?)").bind(made!.id, doc?.body_json ?? "[]").run();
  const tasks = (await c.env.DB.prepare("SELECT title, due_date FROM tasks WHERE project_id=? ORDER BY due_date IS NULL, due_date, id LIMIT 200").bind(p.id).all<{ title: string; due_date: string | null }>()).results;
  await c.env.DB.batch(tasks.map((t, i) => c.env.DB.prepare("INSERT INTO template_tasks (page_id, title, offset_days, position) VALUES (?,?,?,?)")
    .bind(made!.id, t.title, t.due_date ? Math.min(730, Math.max(0, daysBetween(p.start_date, t.due_date))) : 0, i)));
  return c.json({ id: made!.id, tasks: tasks.length }, 201);
});

/** { client_id, title, start_date, end_date? } creates a project from the template: its page text and its tasks, due dates counted from the start. */
templates.post("/:id/use", async (c) => {
  const user = c.get("user");
  const t = await c.env.DB.prepare("SELECT id, duration_days FROM pages WHERE id=? AND kind='template' AND archived_at IS NULL").bind(Number(c.req.param("id"))).first<{ id: number; duration_days: number | null }>();
  if (!t) return c.json({ error: "Template not found" }, 404);
  const b: any = await c.req.json().catch(() => null);
  if (!Number.isInteger(b?.client_id) || !canReachClient(user, b.client_id)) return c.json({ error: "Forbidden" }, 403);
  if (!(await c.env.DB.prepare("SELECT id FROM clients WHERE id=?").bind(b.client_id).first())) return c.json({ error: "Client not found" }, 404);
  const title = typeof b.title === "string" ? b.title.trim().slice(0, 120) : "";
  if (!title) return c.json({ error: "Give the project a name." }, 400);
  if (!isYmd(b.start_date)) return c.json({ error: "Start date must be YYYY-MM-DD." }, 400);
  const end = b.end_date === undefined || b.end_date === "" ? addDays(b.start_date, t.duration_days ?? 30) : b.end_date;
  if (!isYmd(end) || end < b.start_date) return c.json({ error: "The project cannot end before it starts." }, 400);
  const project = await c.env.DB.prepare("INSERT INTO projects (client_id, title, start_date, end_date, created_by) VALUES (?,?,?,?,?) RETURNING id").bind(b.client_id, title, b.start_date, end, user.id).first<{ id: number }>();
  const pageId = (await ensureProjectPage(c.env.DB, project!.id, user.id))!;
  const doc = await c.env.DB.prepare("SELECT body_json FROM documents WHERE page_id=?").bind(t.id).first<{ body_json: string }>();
  if (doc) await c.env.DB.prepare("UPDATE documents SET body_json=? WHERE page_id=?").bind(doc.body_json, pageId).run();
  const tasks = (await c.env.DB.prepare("SELECT title, offset_days FROM template_tasks WHERE page_id=? ORDER BY position, id").bind(t.id).all<{ title: string; offset_days: number }>()).results;
  await c.env.DB.batch(tasks.map((x) => c.env.DB.prepare("INSERT INTO tasks (client_id, title, status, due_date, project_id) VALUES (?,?,?,?,?)")
    .bind(b.client_id, x.title, "todo", addDays(b.start_date, x.offset_days), project!.id)));
  return c.json({ id: project!.id, tasks: tasks.length }, 201);
});

templates.delete("/:id", async (c) => {
  if (c.get("user").staff_role !== "owner") return c.json({ error: "Only an Owner deletes templates." }, 403);
  const r = await c.env.DB.prepare("DELETE FROM pages WHERE id=? AND kind='template'").bind(Number(c.req.param("id"))).run();
  return r.meta.changes ? c.json({ ok: true }) : c.json({ error: "Template not found" }, 404);
});

export default templates;
