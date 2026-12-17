// Automations (DM-style: comment to DM, story mention, story reply, live comment, DM keyword). Mounted at /api/admin/automations behind
// the "ads" feature (Owner and Ads). Rows belong to a client: non-owners only reach their assigned clients. Runs are written by the
// Meta webhook (lib/automation.ts), read here.

import { Hono } from "hono";
import type { Env, Vars } from "../types";
import { canReachClient, reachVia, scopeSql } from "../middleware";
import { parseAutomation, validateActions, validateShape, validateTrigger } from "../lib/automation";

const automations = new Hono<{ Bindings: Env; Variables: Vars }>();
automations.use("/:id", reachVia("id", "SELECT client_id FROM automations WHERE id=?"));
automations.use("/:id/*", reachVia("id", "SELECT client_id FROM automations WHERE id=?"));

const out = (row: any) => {
  const a = parseAutomation(row);
  return { id: a.id, client_id: a.client_id, name: a.name, channel: a.channel, trigger_type: a.trigger_type, trigger: a.trigger, actions: a.actions,
    enabled: a.enabled, daily_limit: a.daily_limit, created_at: row.created_at, updated_at: row.updated_at };
};
const limitOf = (v: unknown) => (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 1000 ? (v as number) : null);

automations.get("/", async (c) => {
  const user = c.get("user");
  const cid = Number(c.req.query("client_id"));
  const where = Number.isInteger(cid) && c.req.query("client_id") ? " AND a.client_id=" + cid : "";
  const { results } = await c.env.DB.prepare(
    `SELECT a.*, (SELECT COUNT(*) FROM automation_runs r WHERE r.automation_id=a.id AND r.status='sent') AS sent_total,
            (SELECT MAX(r.created_at) FROM automation_runs r WHERE r.automation_id=a.id) AS last_run_at
     FROM automations a WHERE 1=1${scopeSql(user, "a.client_id")}${where} ORDER BY a.id DESC`
  ).all<any>();
  return c.json({ automations: results.map((r) => ({ ...out(r), sent_total: r.sent_total, last_run_at: r.last_run_at })) });
});

automations.post("/", async (c) => {
  const b: any = await c.req.json().catch(() => null);
  if (!Number.isInteger(b?.client_id)) return c.json({ error: "Pick a client." }, 400);
  if (!canReachClient(c.get("user"), b.client_id)) return c.json({ error: "Forbidden" }, 403);
  if (!(await c.env.DB.prepare("SELECT id FROM clients WHERE id=?").bind(b.client_id).first())) return c.json({ error: "Client not found" }, 404);
  const name = typeof b.name === "string" ? b.name.trim().slice(0, 120) : "";
  if (!name) return c.json({ error: "Give the automation a name." }, 400);
  const shape = validateShape(b.channel, b.trigger_type);
  if (!shape.ok) return c.json({ error: shape.error }, 400);
  const trig = validateTrigger(shape.value.type, b.trigger);
  if (!trig.ok) return c.json({ error: trig.error }, 400);
  const act = validateActions(shape.value.channel, shape.value.type, b.actions);
  if (!act.ok) return c.json({ error: act.error }, 400);
  const limit = b.daily_limit === undefined ? 200 : limitOf(b.daily_limit);
  if (!limit) return c.json({ error: "daily_limit must be 1 to 1000" }, 400);
  const row = await c.env.DB.prepare(
    "INSERT INTO automations (client_id, name, channel, trigger_type, trigger_json, action_json, enabled, daily_limit) VALUES (?,?,?,?,?,?,?,?) RETURNING *"
  ).bind(b.client_id, name, shape.value.channel, shape.value.type, JSON.stringify(trig.value), JSON.stringify(act.value), b.enabled === true ? 1 : 0, limit).first<any>();
  return c.json(out(row), 201);
});

automations.get("/:id", async (c) => {
  const row = await c.env.DB.prepare("SELECT * FROM automations WHERE id=?").bind(Number(c.req.param("id"))).first<any>();
  return row ? c.json(out(row)) : c.json({ error: "Not found" }, 404);
});

/** Partial update: any of name, enabled, daily_limit, trigger, actions (and channel + trigger_type together). The client never changes. */
automations.put("/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const cur = await c.env.DB.prepare("SELECT * FROM automations WHERE id=?").bind(id).first<any>();
  if (!cur) return c.json({ error: "Not found" }, 404);
  const b: any = await c.req.json().catch(() => null);
  if (!b || typeof b !== "object") return c.json({ error: "Bad request" }, 400);
  const prev = parseAutomation(cur);
  const name = b.name === undefined ? cur.name : typeof b.name === "string" && b.name.trim() ? b.name.trim().slice(0, 120) : null;
  if (name === null) return c.json({ error: "Give the automation a name." }, 400);
  const shape = validateShape(b.channel ?? prev.channel, b.trigger_type ?? prev.trigger_type);
  if (!shape.ok) return c.json({ error: shape.error }, 400);
  const trig = validateTrigger(shape.value.type, b.trigger ?? prev.trigger);
  if (!trig.ok) return c.json({ error: trig.error }, 400);
  const act = validateActions(shape.value.channel, shape.value.type, b.actions ?? prev.actions);
  if (!act.ok) return c.json({ error: act.error }, 400);
  const limit = b.daily_limit === undefined ? prev.daily_limit : limitOf(b.daily_limit);
  if (!limit) return c.json({ error: "daily_limit must be 1 to 1000" }, 400);
  const enabled = b.enabled === undefined ? prev.enabled : b.enabled === true;
  const row = await c.env.DB.prepare(
    "UPDATE automations SET name=?, channel=?, trigger_type=?, trigger_json=?, action_json=?, enabled=?, daily_limit=?, updated_at=datetime('now') WHERE id=? RETURNING *"
  ).bind(name, shape.value.channel, shape.value.type, JSON.stringify(trig.value), JSON.stringify(act.value), enabled ? 1 : 0, limit, id).first<any>();
  return c.json(out(row));
});

automations.delete("/:id", async (c) => {
  const r = await c.env.DB.prepare("DELETE FROM automations WHERE id=?").bind(Number(c.req.param("id"))).run();
  return r.meta.changes ? c.json({ deleted: true }) : c.json({ error: "Not found" }, 404);
});

/** Newest first. ?limit (1-200, default 50), ?before=<run id> for the next page. Also the counts by status for the last 7 days. */
automations.get("/:id/runs", async (c) => {
  const id = Number(c.req.param("id"));
  if (!(await c.env.DB.prepare("SELECT id FROM automations WHERE id=?").bind(id).first())) return c.json({ error: "Not found" }, 404);
  const limit = Math.min(200, Math.max(1, Math.trunc(Number(c.req.query("limit"))) || 50));
  const before = Math.trunc(Number(c.req.query("before"))) || 0;
  const { results } = await c.env.DB.prepare(
    `SELECT id, external_event_id, sender_ref, status, reason, created_at FROM automation_runs WHERE automation_id=?${before ? " AND id<?" : ""} ORDER BY id DESC LIMIT ?`
  ).bind(...(before ? [id, before, limit] : [id, limit])).all();
  const counts = (await c.env.DB.prepare("SELECT status, COUNT(*) n FROM automation_runs WHERE automation_id=? AND created_at>=datetime('now','-7 days') GROUP BY status").bind(id).all<{ status: string; n: number }>()).results;
  return c.json({ runs: results, last_7_days: Object.fromEntries(counts.map((r) => [r.status, r.n])) });
});

export default automations;
