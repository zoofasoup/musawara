// Pages and their documents (audit roadmap PR 1). Mounted at /api/admin/pages behind the "content" feature, so the same rule as
// projects applies: team members with that feature, and only their own clients. Clients never reach this.
// A save names the version it started from; a stale one is refused (409) so two people never overwrite each other silently.

import { Hono, type Context } from "hono";
import type { Env, Vars } from "../types";
import { canReachClient } from "../middleware";
import { backfillProjectPages, checkDoc, docToText, ensureProjectPage, ensureTaskPage, SNAPSHOT_EVERY_MS } from "../lib/pages";

const pages = new Hono<{ Bindings: Env; Variables: Vars }>();
type Ctx = Context<{ Bindings: Env; Variables: Vars }>;

type PageRow = { id: number; kind: string; title: string; icon: string | null; client_id: number | null; project_id: number | null; parent_id: number | null; is_template: number; template_kind: string | null; archived_at: string | null };
const PAGE_COLS = "id, kind, title, icon, client_id, project_id, parent_id, is_template, template_kind, archived_at";

/** The page, if the caller may reach its client. Pages without a client are Owner-only. */
async function reach(c: Ctx, id: number): Promise<PageRow | null> {
  const page = await c.env.DB.prepare(`SELECT ${PAGE_COLS} FROM pages WHERE id=?`).bind(id).first<PageRow>();
  if (!page) return null;
  const u = c.get("user");
  if (page.client_id === null ? u.staff_role !== "owner" : !canReachClient(u, page.client_id)) return null;
  return page;
}

async function payload(c: Ctx, page: PageRow) {
  const [doc, dbs] = await Promise.all([
    c.env.DB.prepare("SELECT body_json, version, updated_at FROM documents WHERE page_id=?").bind(page.id).first<{ body_json: string; version: number; updated_at: string }>(),
    c.env.DB.prepare("SELECT d.id, d.source, d.title FROM databases d WHERE d.page_id=? ORDER BY d.id").bind(page.id).all<{ id: number; source: string; title: string }>(),
  ]);
  const views = dbs.results.length
    ? (await c.env.DB.prepare(`SELECT id, database_id, name, kind, config_json, position FROM views WHERE database_id IN (${dbs.results.map(() => "?").join(",")}) ORDER BY position, id`).bind(...dbs.results.map((d) => d.id)).all()).results
    : [];
  return {
    page,
    document: doc ? { body: JSON.parse(doc.body_json), version: doc.version, updated_at: doc.updated_at } : { body: [], version: 0, updated_at: null },
    databases: dbs.results.map((d) => ({ ...d, views: views.filter((v: any) => v.database_id === d.id) })),
  };
}

/** The page of a project, made on first use (idempotent). */
pages.get("/project/:projectId", async (c) => {
  const pid = Number(c.req.param("projectId"));
  const project = Number.isInteger(pid) ? await c.env.DB.prepare("SELECT client_id FROM projects WHERE id=?").bind(pid).first<{ client_id: number }>() : null;
  if (!project || !canReachClient(c.get("user"), project.client_id)) return c.json({ error: "Project not found" }, 404);
  const pageId = await ensureProjectPage(c.env.DB, pid, c.get("user").id);
  const page = await reach(c, pageId!);
  return page ? c.json(await payload(c, page)) : c.json({ error: "Page not found" }, 404);
});

/** The body page of a task, made on first use. */
pages.get("/task/:taskId", async (c) => {
  const tid = Number(c.req.param("taskId"));
  const task = Number.isInteger(tid) ? await c.env.DB.prepare("SELECT client_id FROM tasks WHERE id=?").bind(tid).first<{ client_id: number }>() : null;
  if (!task || !canReachClient(c.get("user"), task.client_id)) return c.json({ error: "Task not found" }, 404);
  const page = await reach(c, (await ensureTaskPage(c.env.DB, tid, c.get("user").id))!);
  return page ? c.json(await payload(c, page)) : c.json({ error: "Page not found" }, 404);
});

pages.get("/:id", async (c) => {
  const page = await reach(c, Number(c.req.param("id")));
  return page ? c.json(await payload(c, page)) : c.json({ error: "Page not found" }, 404);
});

/** Save the document. Body: { body: PlateNode[], version }. Answers { version } or 409 with the current version. */
pages.put("/:id/document", async (c) => {
  const page = await reach(c, Number(c.req.param("id")));
  if (!page) return c.json({ error: "Page not found" }, 404);
  const b: any = await c.req.json().catch(() => null);
  const err = checkDoc(b?.body);
  if (err) return c.json({ error: err }, 400);
  if (!Number.isInteger(b?.version)) return c.json({ error: "Send the version you started from." }, 400);
  const user = c.get("user");
  const json = JSON.stringify(b.body);
  const cur = await c.env.DB.prepare("SELECT body_json, version FROM documents WHERE page_id=?").bind(page.id).first<{ body_json: string; version: number }>();
  if (!cur) return c.json({ error: "Page has no document" }, 404);
  // Compare-and-set on the version: a concurrent save that got in first makes this update change nothing.
  const r = await c.env.DB.prepare("UPDATE documents SET body_json=?, version=version+1, updated_by=?, updated_at=datetime('now') WHERE page_id=? AND version=?")
    .bind(json, user.id, page.id, b.version).run();
  if (!r.meta.changes) return c.json({ error: "Someone saved this page first. Reload to see their changes.", version: cur.version }, 409);
  const last = await c.env.DB.prepare("SELECT created_at FROM page_versions WHERE page_id=? ORDER BY id DESC LIMIT 1").bind(page.id).first<{ created_at: string }>();
  if (!last || Date.now() - Date.parse(last.created_at.replace(" ", "T") + "Z") >= SNAPSHOT_EVERY_MS) {
    await c.env.DB.prepare("INSERT INTO page_versions (page_id, body_json, created_by) VALUES (?,?,?)").bind(page.id, cur.body_json, user.id).run();
  }
  await c.env.DB.prepare("UPDATE pages SET updated_at=datetime('now') WHERE id=?").bind(page.id).run();
  // The project keeps a plain-text copy of its page for one release so a rollback loses nothing (roadmap PR 3).
  if (page.kind === "project" && page.project_id) {
    await c.env.DB.prepare("UPDATE projects SET notes=? WHERE id=?").bind(docToText(b.body).slice(0, 4000), page.project_id).run();
  }
  return c.json({ version: b.version + 1 });
});

/** Owner only: give every project without one its page. Safe to run again. */
pages.post("/backfill", async (c) => c.json({ created: await backfillProjectPages(c.env.DB) }));

export default pages;
