// Action and read tools of the MCP server. Every tool is explicit and scoped; none returns a secret, token,
// encrypted column, contact match key or buyer data. The only write is create_task.

import type { Env } from "../types";
import { clientTotals } from "./metrics";
import { TASK_STATUSES } from "./ops";

const MAX = 50;
export const AI_TASK_MARKER = "[AI] ";

export const PLATFORM_TOOLS = [
  {
    name: "list_clients",
    description: "All clients (brands) with their id and name. Call this first to get a client_id for the other tools.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_client_summary",
    description: "Ad spend, leads, sales count, sales value, ROAS and CPA of one client for a date range, the same numbers as the dashboard. Defaults to the last 30 days.",
    inputSchema: {
      type: "object",
      properties: {
        client_id: { type: "integer", minimum: 1, description: "Client id from list_clients." },
        from: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "First day, YYYY-MM-DD. Optional." },
        to: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "Last day, YYYY-MM-DD. Optional." },
      },
      required: ["client_id"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "list_tasks",
    description: `Tasks of the project board, soonest due first (at most ${MAX}). Tasks created through this connector start with "${AI_TASK_MARKER.trim()}".`,
    inputSchema: {
      type: "object",
      properties: {
        client_id: { type: "integer", minimum: 1, description: "Only this client. Optional." },
        status: { type: "string", enum: [...TASK_STATUSES], description: "Only this status. Optional." },
        limit: { type: "integer", minimum: 1, maximum: MAX, description: `How many, default 20, at most ${MAX}.` },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "create_task",
    description: `Add one task (status todo, no owner) to a client's project board. The title is stored with the prefix "${AI_TASK_MARKER.trim()}" so the team can see it came from an AI client. This is the only tool that writes.`,
    inputSchema: {
      type: "object",
      properties: {
        client_id: { type: "integer", minimum: 1, description: "Client id from list_clients." },
        title: { type: "string", minLength: 1, maxLength: 190, description: "What needs doing." },
        due_date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "YYYY-MM-DD. Optional." },
      },
      required: ["client_id", "title"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
  },
  {
    name: "list_alerts",
    description: `Open (not acknowledged) ad alerts, newest first (at most ${MAX}), with the client and ad account name.`,
    inputSchema: {
      type: "object",
      properties: {
        client_id: { type: "integer", minimum: 1, description: "Only this client. Optional." },
        limit: { type: "integer", minimum: 1, maximum: MAX, description: `How many, default 20, at most ${MAX}.` },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
];

const text = (t: string, isError = false) => ({ content: [{ type: "text", text: t }], ...(isError ? { isError: true } : {}) });
const json = (v: unknown) => text(JSON.stringify(v, null, 2));

const isDate = (d: unknown): d is string => {
  if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
};
const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;

function checkKeys(args: Record<string, unknown>, allowed: string[]): string | null {
  const extra = Object.keys(args).filter((k) => !allowed.includes(k));
  return extra.length ? `Unknown argument: ${extra.join(", ")}.` : null;
}

function limitOf(v: unknown): number | string {
  if (v === undefined) return 20;
  if (!Number.isInteger(v) || (v as number) < 1 || (v as number) > MAX) return `limit must be a whole number from 1 to ${MAX}.`;
  return v as number;
}

const clientExists = async (db: D1Database, id: number) => !!(await db.prepare("SELECT id FROM clients WHERE id=?").bind(id).first());

/** Returns null when the name is not one of these tools. */
export async function callPlatformTool(env: Pick<Env, "DB">, name: string, args: Record<string, unknown>) {
  const db = env.DB;

  if (name === "list_clients") {
    const bad = checkKeys(args, []);
    if (bad) return text(bad, true);
    const r = await db.prepare("SELECT id, name FROM clients ORDER BY name LIMIT 500").all<{ id: number; name: string }>();
    return json({ clients: r.results });
  }

  if (name === "get_client_summary") {
    const bad = checkKeys(args, ["client_id", "from", "to"]);
    if (bad) return text(bad, true);
    if (!isId(args.client_id)) return text("client_id must be a positive whole number (see list_clients).", true);
    if (args.from !== undefined && !isDate(args.from)) return text("from must be a real date, YYYY-MM-DD.", true);
    if (args.to !== undefined && !isDate(args.to)) return text("to must be a real date, YYYY-MM-DD.", true);
    const client = await db.prepare("SELECT id, name FROM clients WHERE id=?").bind(args.client_id).first<{ id: number; name: string }>();
    if (!client) return text(`No client with id ${args.client_id}. Use list_clients.`, true);
    const to = (args.to as string | undefined) ?? new Date().toISOString().slice(0, 10);
    const from = (args.from as string | undefined) ?? new Date(new Date(`${to}T00:00:00Z`).getTime() - 29 * 86400000).toISOString().slice(0, 10);
    if (from > to) return text("from must not be after to.", true);
    const t = await clientTotals(env as Env, client.id, from, to);
    return json({
      client: { id: client.id, name: client.name },
      range: { from, to },
      ad_spend: t.ad_spend,
      meta_spend: t.spend,
      leads: t.leads,
      cost_per_lead: t.cpl,
      sales: t.purchases,
      sales_value: t.purchase_value,
      roas: t.roas,
      cpa: t.cpa,
    });
  }

  if (name === "list_tasks") {
    const bad = checkKeys(args, ["client_id", "status", "limit"]);
    if (bad) return text(bad, true);
    if (args.client_id !== undefined && !isId(args.client_id)) return text("client_id must be a positive whole number.", true);
    if (args.status !== undefined && !(TASK_STATUSES as readonly string[]).includes(args.status as string)) return text(`status must be one of: ${TASK_STATUSES.join(", ")}.`, true);
    const limit = limitOf(args.limit);
    if (typeof limit === "string") return text(limit, true);
    const where: string[] = [];
    const binds: unknown[] = [];
    if (args.client_id !== undefined) { where.push("t.client_id=?"); binds.push(args.client_id); }
    if (args.status !== undefined) { where.push("t.status=?"); binds.push(args.status); }
    const r = await db
      .prepare(
        `SELECT t.id, t.client_id, c.name client_name, t.title, t.status, t.assignee, t.due_date FROM tasks t JOIN clients c ON c.id=t.client_id
         ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY t.due_date IS NULL, t.due_date, t.id LIMIT ?`
      )
      .bind(...binds, limit)
      .all();
    return json({ tasks: r.results });
  }

  if (name === "create_task") {
    const bad = checkKeys(args, ["client_id", "title", "due_date"]);
    if (bad) return text(bad, true);
    if (!isId(args.client_id)) return text("client_id must be a positive whole number (see list_clients).", true);
    if (typeof args.title !== "string" || !args.title.trim() || args.title.trim().length > 190) return text("title is required, at most 190 characters.", true);
    if (args.due_date !== undefined && !isDate(args.due_date)) return text("due_date must be a real date, YYYY-MM-DD.", true);
    if (!(await clientExists(db, args.client_id))) return text(`No client with id ${args.client_id}. Use list_clients.`, true);
    const title = AI_TASK_MARKER + args.title.trim().replace(/^\[AI\]\s*/i, "");
    const task = await db
      .prepare("INSERT INTO tasks (client_id, title, status, due_date) VALUES (?,?,'todo',?) RETURNING id, client_id, title, status, due_date")
      .bind(args.client_id, title, (args.due_date as string | undefined) ?? null)
      .first();
    return json({ created: task });
  }

  if (name === "list_alerts") {
    const bad = checkKeys(args, ["client_id", "limit"]);
    if (bad) return text(bad, true);
    if (args.client_id !== undefined && !isId(args.client_id)) return text("client_id must be a positive whole number.", true);
    const limit = limitOf(args.limit);
    if (typeof limit === "string") return text(limit, true);
    const r = await db
      .prepare(
        `SELECT al.id, a.client_id, cl.name client_name, a.account_name, al.type, al.severity, al.message, al.date, al.created_at
         FROM alerts al JOIN ad_accounts a ON a.id=al.ad_account_id JOIN clients cl ON cl.id=a.client_id
         WHERE al.acknowledged=0${args.client_id !== undefined ? " AND a.client_id=?" : ""} ORDER BY al.created_at DESC, al.id DESC LIMIT ?`
      )
      .bind(...(args.client_id !== undefined ? [args.client_id] : []), limit)
      .all();
    return json({ alerts: r.results });
  }

  return null;
}
