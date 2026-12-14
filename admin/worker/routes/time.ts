// Time tracking per client (audit roadmap PR 14). Mounted at /api/admin/time behind the "content" feature: a person logs time on a
// task of a brand they can reach, either by a timer (start / stop) or by typing minutes. Rollups by task, project and client.

import { Hono, type Context } from "hono";
import type { Env, Vars } from "../types";
import { canReachClient, scopeSql } from "../middleware";
import { isYmd } from "../lib/planning";
import { ymdInTz } from "../lib/dates";

const time = new Hono<{ Bindings: Env; Variables: Vars }>();
type Ctx = Context<{ Bindings: Env; Variables: Vars }>;
const today = () => ymdInTz("Asia/Jakarta");

type Task = { id: number; client_id: number; project_id: number | null };
async function reachTask(c: Ctx, id: unknown): Promise<Task | null> {
  if (!Number.isInteger(id)) return null;
  const t = await c.env.DB.prepare("SELECT id, client_id, project_id FROM tasks WHERE id=?").bind(id).first<Task>();
  return t && canReachClient(c.get("user"), t.client_id) ? t : null;
}

/** Minutes since a SQLite "YYYY-MM-DD HH:MM:SS" UTC timestamp, rounded to the nearest minute and at least 1 so a stop is never zero. */
const since = (stamp: string) => Math.min(1440, Math.max(1, Math.round((Date.now() - Date.parse(stamp.replace(" ", "T") + "Z")) / 60000)));

/** Entries and totals for one task (?task_id=), one project (?project_id=) or a brand (?client_id=). Also my running timer. */
time.get("/", async (c) => {
  const user = c.get("user");
  const q = (k: string) => (Number.isInteger(Number(c.req.query(k))) && Number(c.req.query(k)) > 0 ? Number(c.req.query(k)) : null);
  const [task, project, client] = [q("task_id"), q("project_id"), q("client_id")];
  const from = c.req.query("from"), to = c.req.query("to");
  const { results } = await c.env.DB.prepare(
    `SELECT e.id, e.user_id, u.name AS user_name, e.client_id, e.project_id, e.task_id, tk.title AS task_title, e.minutes, e.day, e.note
     FROM time_entries e JOIN users u ON u.id=e.user_id LEFT JOIN tasks tk ON tk.id=e.task_id
     WHERE e.started_at IS NULL AND (?1 IS NULL OR e.task_id=?1) AND (?2 IS NULL OR e.project_id=?2) AND (?3 IS NULL OR e.client_id=?3)
       AND (?4 IS NULL OR e.day>=?4) AND (?5 IS NULL OR e.day<=?5)${scopeSql(user, "e.client_id")}
     ORDER BY e.day DESC, e.id DESC LIMIT 500`
  ).bind(task, project, client, isYmd(from) ? from : null, isYmd(to) ? to : null).all<any>();
  const running = await c.env.DB.prepare("SELECT id, task_id, client_id, started_at FROM time_entries WHERE user_id=? AND started_at IS NOT NULL").bind(user.id).first<any>();
  return c.json({ entries: results, total_minutes: results.reduce((n: number, e: any) => n + e.minutes, 0), running });
});

/** Type minutes: { task_id, minutes, day?, note? }. */
time.post("/", async (c) => {
  const b: any = await c.req.json().catch(() => null);
  const task = await reachTask(c, b?.task_id);
  if (!task) return c.json({ error: "Task not found" }, 404);
  if (!Number.isInteger(b.minutes) || b.minutes < 1 || b.minutes > 1440) return c.json({ error: "Minutes must be between 1 and 1440." }, 400);
  if (b.day !== undefined && !isYmd(b.day)) return c.json({ error: "Day must be YYYY-MM-DD." }, 400);
  const note = typeof b.note === "string" ? b.note.trim().slice(0, 200) : "";
  const row = await c.env.DB.prepare("INSERT INTO time_entries (user_id, client_id, project_id, task_id, minutes, day, note) VALUES (?,?,?,?,?,?,?) RETURNING id")
    .bind(c.get("user").id, task.client_id, task.project_id, task.id, b.minutes, b.day ?? today(), note).first<{ id: number }>();
  return c.json({ id: row!.id }, 201);
});

/** Stops my running timer (if any) and saves its minutes. Returns the minutes saved, or null when nothing was running. */
async function stopMine(c: Ctx): Promise<number | null> {
  const run = await c.env.DB.prepare("SELECT id, started_at FROM time_entries WHERE user_id=? AND started_at IS NOT NULL").bind(c.get("user").id).first<{ id: number; started_at: string }>();
  if (!run) return null;
  const minutes = since(run.started_at);
  await c.env.DB.prepare("UPDATE time_entries SET minutes=?, started_at=NULL WHERE id=?").bind(minutes, run.id).run();
  return minutes;
}

/** Start a timer on a task. A timer already running is stopped and saved first. */
time.post("/start", async (c) => {
  const b: any = await c.req.json().catch(() => null);
  const task = await reachTask(c, b?.task_id);
  if (!task) return c.json({ error: "Task not found" }, 404);
  const stopped = await stopMine(c);
  await c.env.DB.prepare("INSERT INTO time_entries (user_id, client_id, project_id, task_id, minutes, day, started_at) VALUES (?,?,?,?,0,?,datetime('now'))")
    .bind(c.get("user").id, task.client_id, task.project_id, task.id, today()).run();
  return c.json({ ok: true, stopped_minutes: stopped });
});

time.post("/stop", async (c) => {
  const minutes = await stopMine(c);
  return minutes === null ? c.json({ error: "No timer is running." }, 400) : c.json({ minutes });
});

/** Delete an entry: your own, or any when you are an Owner. */
time.delete("/:id", async (c) => {
  const user = c.get("user");
  const e = await c.env.DB.prepare("SELECT id, user_id, client_id FROM time_entries WHERE id=?").bind(Number(c.req.param("id"))).first<{ id: number; user_id: number; client_id: number }>();
  if (!e || !canReachClient(user, e.client_id)) return c.json({ error: "Entry not found" }, 404);
  if (e.user_id !== user.id && user.staff_role !== "owner") return c.json({ error: "Forbidden" }, 403);
  await c.env.DB.prepare("DELETE FROM time_entries WHERE id=?").bind(e.id).run();
  return c.json({ ok: true });
});

/** Hours per client and project for a period (?from=&to=), for the Owner's view of where time goes. */
time.get("/summary", async (c) => {
  const user = c.get("user");
  const from = c.req.query("from"), to = c.req.query("to");
  const { results } = await c.env.DB.prepare(
    `SELECT e.client_id, cl.name AS client_name, e.project_id, pr.title AS project_title, SUM(e.minutes) AS minutes
     FROM time_entries e JOIN clients cl ON cl.id=e.client_id LEFT JOIN projects pr ON pr.id=e.project_id
     WHERE e.started_at IS NULL AND (?1 IS NULL OR e.day>=?1) AND (?2 IS NULL OR e.day<=?2)${scopeSql(user, "e.client_id")}
     GROUP BY e.client_id, e.project_id ORDER BY cl.name, minutes DESC LIMIT 500`
  ).bind(isYmd(from) ? from : null, isYmd(to) ? to : null).all<any>();
  return c.json({ rows: results });
});

export default time;
