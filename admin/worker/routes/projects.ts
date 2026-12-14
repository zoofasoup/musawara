// Big projects and what hangs under them. Mounted inside the planning routes (/api/admin/plan/projects and /plan/today), so the
// same rule applies: team members with the "content" feature, and only their own clients. Clients never reach this.
// Linking a card to a project deliberately does NOT bump its updated_at: that would push it to Notion and make the Notion pull
// treat it as "edited in the app more recently".

import { Hono, type Context } from "hono";
import type { Env, Vars } from "../types";
import { canReachClient, scopeSql } from "../middleware";
import { isYmd } from "../lib/planning";
import { clientTotals } from "../lib/metrics";
import { staffCan } from "../../shared/permissions";
import { ymdInTz } from "../lib/dates";
import { childDone, childOverdue, openFirst, outsideRange, projectVerdict, type Child } from "../lib/projects";

const projects = new Hono<{ Bindings: Env; Variables: Vars }>();
type Ctx = Context<{ Bindings: Env; Variables: Vars }>;
const actor = (c: Ctx) => {
  const a = c.get("access");
  return (a ? (a.type === "user" ? a.user : null) : c.get("user"))!;
};
const mine = (c: Ctx, column: string) => scopeSql(actor(c), column);
const today = () => ymdInTz("Asia/Jakarta");
const idList = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is number => Number.isInteger(x) && x > 0))].slice(0, 200) : []);
const marks = (n: number) => Array(n).fill("?").join(",");

const PROJECT_SELECT = `SELECT p.id, p.client_id, cl.name AS client_name, p.title, p.start_date, p.end_date, p.owner_user_id, u.name AS owner_name,
  p.status_override, p.notes FROM projects p JOIN clients cl ON cl.id=p.client_id LEFT JOIN users u ON u.id=p.owner_user_id`;

type Row = { id: number; client_id: number; client_name: string; title: string; start_date: string; end_date: string; owner_user_id: number | null; owner_name: string | null; status_override: "paused" | "done" | "cancelled" | null; notes: string };
type FullChild = Child & { project_id: number | null; client_id: number; owner_user_id: number | null; owner_name: string | null; content_kind?: string | null; campaign?: string | null };

/** Cards and tasks matching a WHERE clause written against alias `x` (columns project_id, client_id, owner_user_id). */
async function children(c: Ctx, where: string, binds: unknown[]): Promise<FullChild[]> {
  const [cards, tasks] = await Promise.all([
    c.env.DB.prepare(`SELECT 'card' AS kind, x.id, x.title, x.planned_date AS date, x.progress, x.stage, x.kind AS content_kind, x.campaign,
        x.project_id, x.client_id, x.owner_user_id, u.name AS owner_name
      FROM content_plans x LEFT JOIN users u ON u.id=x.owner_user_id WHERE ${where}${mine(c, "x.client_id")} ORDER BY x.planned_date, x.id LIMIT 2000`).bind(...binds).all<FullChild>(),
    c.env.DB.prepare(`SELECT 'task' AS kind, x.id, x.title, x.due_date AS date, x.status, x.project_id, x.client_id, x.owner_user_id, u.name AS owner_name
      FROM tasks x LEFT JOIN users u ON u.id=x.owner_user_id WHERE ${where}${mine(c, "x.client_id")} ORDER BY x.due_date, x.id LIMIT 2000`).bind(...binds).all<FullChild>(),
  ]);
  return [...cards.results, ...tasks.results];
}

const withFlags = (list: FullChild[], t: string) => list.map((x) => ({ ...x, done: childDone(x), overdue: childOverdue(x, t) }));

const find = (c: Ctx, id: number) => c.env.DB.prepare(`${PROJECT_SELECT} WHERE p.id=?${mine(c, "p.client_id")}`).bind(id).first<Row>();

/** Projects overlapping a month (?month=YYYY-MM), or every project when no month is given. Each with its verdict and items. */
projects.get("/projects", async (c) => {
  const month = c.req.query("month");
  const cid = Number(c.req.query("client_id")) || null;
  if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return c.json({ error: "Month must be YYYY-MM." }, 400);
  const first = month ? `${month}-01` : null;
  const next = month ? new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 1)).toISOString().slice(0, 10) : null;
  const { results } = await c.env.DB.prepare(
    `${PROJECT_SELECT} WHERE (?1 IS NULL OR p.client_id=?1) AND (?2 IS NULL OR (p.end_date >= ?2 AND p.start_date < ?3))${mine(c, "p.client_id")} ORDER BY cl.name, p.start_date, p.id`
  ).bind(cid, first, next).all<Row>();
  const ids = results.map((p) => p.id);
  const all = ids.length ? await children(c, `x.project_id IN (SELECT value FROM json_each(?))`, [JSON.stringify(ids)]) : [];
  const t = today();
  return c.json({
    today: t,
    projects: results.map((p) => {
      const mineOnes = all.filter((x) => x.project_id === p.id);
      return { ...p, verdict: projectVerdict(p, mineOnes, t), items: withFlags(mineOnes, t) };
    }),
  });
});

/** Small list for pickers, plus the team members who can own things. */
projects.get("/projects/options", async (c) => {
  const [rows, owners] = await Promise.all([
    c.env.DB.prepare(`SELECT p.id, p.client_id, p.title, p.start_date, p.end_date FROM projects p WHERE (p.status_override IS NULL OR p.status_override='paused')${mine(c, "p.client_id")} ORDER BY p.end_date DESC LIMIT 200`).all(),
    c.env.DB.prepare("SELECT id, name FROM users WHERE role='admin' ORDER BY name").all(),
  ]);
  return c.json({ projects: rows.results, owners: owners.results });
});

type Body = { client_id?: number; title?: string; start_date?: string; end_date?: string; owner_user_id?: number | null; status_override?: string | null; notes?: string };

async function check(c: Ctx, b: Body, current: { start_date: string; end_date: string } | null): Promise<string | null> {
  if (b.title !== undefined && (typeof b.title !== "string" || !b.title.trim() || b.title.length > 120)) return "Give the project a name (up to 120 characters).";
  for (const k of ["start_date", "end_date"] as const) if (b[k] !== undefined && !isYmd(b[k])) return "Dates must be YYYY-MM-DD.";
  const start = b.start_date ?? current?.start_date, end = b.end_date ?? current?.end_date;
  if (start && end && end < start) return "The project cannot end before it starts.";
  if (b.status_override != null && !["paused", "done", "cancelled"].includes(b.status_override)) return "Unknown status.";
  if (b.notes !== undefined && (typeof b.notes !== "string" || b.notes.length > 4000)) return "Notes are too long.";
  if (b.owner_user_id != null && !(await c.env.DB.prepare("SELECT id FROM users WHERE id=? AND role='admin'").bind(b.owner_user_id).first())) return "Owner must be a team member.";
  return null;
}

projects.post("/projects", async (c) => {
  const b: Body = (await c.req.json().catch(() => null)) ?? {};
  if (!Number.isInteger(b.client_id)) return c.json({ error: "Pick a brand." }, 400);
  if (!canReachClient(actor(c), b.client_id!)) return c.json({ error: "Forbidden" }, 403);
  if (!(await c.env.DB.prepare("SELECT id FROM clients WHERE id=?").bind(b.client_id).first())) return c.json({ error: "Client not found" }, 404);
  if (b.title === undefined || b.start_date === undefined || b.end_date === undefined) return c.json({ error: "A project needs a name, a start date and an end date." }, 400);
  const err = await check(c, b, null);
  if (err) return c.json({ error: err }, 400);
  const row = await c.env.DB.prepare("INSERT INTO projects (client_id, title, start_date, end_date, owner_user_id, notes, created_by) VALUES (?,?,?,?,?,?,?) RETURNING id")
    .bind(b.client_id, b.title.trim(), b.start_date, b.end_date, b.owner_user_id ?? null, b.notes ?? "", actor(c).id).first<{ id: number }>();
  return c.json({ id: row!.id }, 201);
});

projects.get("/projects/:id", async (c) => {
  const p = await find(c, Number(c.req.param("id")));
  if (!p) return c.json({ error: "Project not found" }, 404);
  const list = await children(c, "x.project_id=?", [p.id]);
  const t = today();
  const order = openFirst(list, t).map((x) => `${x.kind}:${x.id}`);
  const sorted = [...list].sort((a, b) => (order.indexOf(`${a.kind}:${a.id}`) + 1 || 9999) - (order.indexOf(`${b.kind}:${b.id}`) + 1 || 9999));
  return c.json({ today: t, project: p, verdict: projectVerdict(p, list, t), items: withFlags(sorted, t), outside: outsideRange(list, p.start_date, p.end_date).length });
});

/** What the ads brought in over the project's dates (up to today): spend, leads, sales, ROAS. Only for roles that may see ad numbers. */
projects.get("/projects/:id/results", async (c) => {
  if (!staffCan(c.get("user").staff_role, "ads")) return c.json({ error: "Forbidden" }, 403);
  const p = await find(c, Number(c.req.param("id")));
  if (!p) return c.json({ error: "Project not found" }, 404);
  const t = today();
  const to = p.end_date < t ? p.end_date : t;
  if (to < p.start_date) return c.json({ from: p.start_date, to, started: false });
  const x = await clientTotals(c.env, p.client_id, p.start_date, to);
  return c.json({ from: p.start_date, to, started: true, ad_spend: x.ad_spend, leads: x.leads, purchases: x.purchases, purchase_value: x.purchase_value, roas: x.roas, cpl: x.cpl });
});

projects.patch("/projects/:id", async (c) => {
  const p = await find(c, Number(c.req.param("id")));
  if (!p) return c.json({ error: "Project not found" }, 404);
  const b: Body = (await c.req.json().catch(() => null)) ?? {};
  const err = await check(c, b, p);
  if (err) return c.json({ error: err }, 400);
  const has = (k: keyof Body) => k in b;
  const start = b.start_date ?? p.start_date, end = b.end_date ?? p.end_date;
  await c.env.DB.prepare("UPDATE projects SET title=?, start_date=?, end_date=?, owner_user_id=?, status_override=?, notes=?, updated_at=datetime('now') WHERE id=?")
    .bind(b.title?.trim() ?? p.title, start, end, has("owner_user_id") ? b.owner_user_id ?? null : p.owner_user_id, has("status_override") ? b.status_override ?? null : p.status_override, b.notes ?? p.notes, p.id).run();
  // Items are never moved by themselves: say how many now fall outside so a person can decide.
  const outside = outsideRange(await children(c, "x.project_id=?", [p.id]), start, end).length;
  return c.json({ ok: true, outside });
});

projects.delete("/projects/:id", async (c) => {
  const p = await find(c, Number(c.req.param("id")));
  if (!p) return c.json({ error: "Project not found" }, 404);
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE content_plans SET project_id=NULL WHERE project_id=?").bind(p.id),
    c.env.DB.prepare("UPDATE tasks SET project_id=NULL WHERE project_id=?").bind(p.id),
    c.env.DB.prepare("DELETE FROM projects WHERE id=?").bind(p.id),
  ]);
  return c.json({ ok: true });
});

/** Attach or detach items. Only items of the project's own brand are touched. */
async function setLink(c: Ctx, attach: boolean) {
  const p = await find(c, Number(c.req.param("id")));
  if (!p) return c.json({ error: "Project not found" }, 404);
  const b: any = await c.req.json().catch(() => null);
  const cards = idList(b?.cards), tasks = idList(b?.tasks);
  let changed = 0;
  for (const [table, ids] of [["content_plans", cards], ["tasks", tasks]] as const) {
    if (!ids.length) continue;
    const r = await c.env.DB.prepare(
      attach ? `UPDATE ${table} SET project_id=? WHERE client_id=? AND id IN (${marks(ids.length)})` : `UPDATE ${table} SET project_id=NULL WHERE project_id=? AND client_id=? AND id IN (${marks(ids.length)})`
    ).bind(p.id, p.client_id, ...ids).run();
    changed += r.meta.changes ?? 0;
  }
  return c.json({ changed });
}
projects.post("/projects/:id/link", (c) => setLink(c, true));
projects.post("/projects/:id/unlink", (c) => setLink(c, false));

/** Unattached items of the same brand that could belong here: dated inside the project, or their campaign text matches its name. */
projects.get("/projects/:id/suggest", async (c) => {
  const p = await find(c, Number(c.req.param("id")));
  if (!p) return c.json({ error: "Project not found" }, 404);
  const list = await children(c, "x.project_id IS NULL AND x.client_id=?", [p.client_id]);
  const name = p.title.toLowerCase();
  const scored = list.map((x) => {
    const campaign = (x.campaign ?? "").trim().toLowerCase();
    const match = campaign !== "" && (name.includes(campaign) || campaign.includes(name));
    const inside = x.date !== null && x.date >= p.start_date && x.date <= p.end_date;
    return { ...x, match, inside, done: childDone(x) };
  });
  return c.json({ items: scored.filter((x) => x.match || x.inside || (x.date === null && !x.done)).sort((a, b) => Number(b.match) - Number(a.match) || (a.date ?? "9999").localeCompare(b.date ?? "9999")).slice(0, 200) });
});

/** Open items that are due: mine by default (?all=1 for everyone): overdue, today and the next 7 days. */
projects.get("/today", async (c) => {
  const t = today();
  const week = new Date(Date.parse(`${t}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
  const all = c.req.query("all") === "1";
  const list = all
    ? await children(c, "(x.project_id IS NOT NULL OR x.owner_user_id IS NOT NULL)", [])
    : await children(c, "x.owner_user_id=?", [actor(c).id]);
  const names = new Map((await c.env.DB.prepare(`SELECT p.id, p.title, cl.name AS client_name FROM projects p JOIN clients cl ON cl.id=p.client_id WHERE 1=1${mine(c, "p.client_id")}`).all<{ id: number; title: string; client_name: string }>()).results.map((p) => [p.id, p]));
  const clients = new Map((await c.env.DB.prepare("SELECT id, name FROM clients").all<{ id: number; name: string }>()).results.map((x) => [x.id, x.name]));
  const due = openFirst(list, t).filter((x) => childOverdue(x, t) || (x.date !== null && x.date <= week)) as FullChild[];
  return c.json({
    today: t,
    items: due.map((x) => ({ ...x, done: false, overdue: childOverdue(x, t), project_title: x.project_id ? names.get(x.project_id)?.title ?? null : null, client_name: clients.get(x.client_id) ?? "" })),
  });
});

export default projects;
