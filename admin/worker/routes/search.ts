// Search for the Cmd+K menu (audit roadmap PR 9): clients, projects, tasks and content cards whose title contains the words.
// Open to every team member; each part is filled only when the role has the feature behind it and only for the person's own
// clients, so the menu never leaks a title the person could not open.
import { Hono } from "hono";
import type { Env, Vars } from "../types";
import { scopeSql } from "../middleware";
import { staffCan } from "../../shared/permissions";

const search = new Hono<{ Bindings: Env; Variables: Vars }>();
const like = (q: string) => `%${q.replace(/[\\%_]/g, (m) => "\\" + m)}%`;

search.get("/", async (c) => {
  const q = (c.req.query("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return c.json({ clients: [], projects: [], tasks: [], cards: [] });
  const user = c.get("user");
  const w = like(q);
  const content = staffCan(user.staff_role, "content");
  const [clients, projects, tasks, cards] = await Promise.all([
    c.env.DB.prepare(`SELECT id, name FROM clients WHERE name LIKE ? ESCAPE '\\'${scopeSql(user, "id")} ORDER BY name LIMIT 5`).bind(w).all<{ id: number; name: string }>(),
    content ? c.env.DB.prepare(`SELECT p.id, p.title, cl.name AS client_name FROM projects p JOIN clients cl ON cl.id=p.client_id WHERE p.title LIKE ? ESCAPE '\\'${scopeSql(user, "p.client_id")} ORDER BY p.end_date DESC LIMIT 5`).bind(w).all<any>() : null,
    content ? c.env.DB.prepare(`SELECT t.id, t.title, t.status, t.project_id, cl.name AS client_name FROM tasks t JOIN clients cl ON cl.id=t.client_id WHERE t.title LIKE ? ESCAPE '\\'${scopeSql(user, "t.client_id")} ORDER BY t.id DESC LIMIT 6`).bind(w).all<any>() : null,
    content ? c.env.DB.prepare(`SELECT x.id, x.title, cl.name AS client_name FROM content_plans x JOIN clients cl ON cl.id=x.client_id WHERE x.title LIKE ? ESCAPE '\\'${scopeSql(user, "x.client_id")} ORDER BY x.planned_date DESC LIMIT 6`).bind(w).all<any>() : null,
  ]);
  return c.json({ clients: clients.results, projects: projects?.results ?? [], tasks: tasks?.results ?? [], cards: cards?.results ?? [] });
});

export default search;
