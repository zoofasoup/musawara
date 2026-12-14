// My tasks, the parts that are not content cards or team tasks (those come from /plan/today): what else is waiting on this
// person, by role (owner decision #8, audit 2026-12-12 PR 9). Open to every team member; each part is filled only when the
// role has the feature behind it, so a role never sees work it could not act on.
//   revisions  approvals: requests the client sent back for changes (mine = I sent the request)
//   followups  crm:       open CRM follow-ups assigned to me, late or due within a week
//   alerts     ads:       open alerts per client
// ?all=1 (Owners only) widens revisions and follow-ups to everyone's.

import { Hono } from "hono";
import type { Env, Vars } from "../types";
import { scopeSql } from "../middleware";
import { staffCan } from "../../shared/permissions";
import { ymdInTz } from "../lib/dates";
import { accountsOf, gatewayAccounts } from "../lib/waAccounts";

const myWork = new Hono<{ Bindings: Env; Variables: Vars }>();

export type Revision = { id: number; client_id: number; client_name: string; title: string; version: number; updated_at: string; created_by_name: string | null };
export type FollowUp = { id: number; wa_account_id: number; phone: string; title: string; due_date: string; assignee_name: string | null; overdue: boolean };
export type Mention = { id: number; title: string; client_name: string | null; by_name: string | null; created_at: string; project_id: number | null; task_id: number | null };
export type AlertCount = { client_id: number; client_name: string; open: number };

myWork.get("/", async (c) => {
  const user = c.get("user");
  const role = user.staff_role;
  const all = c.req.query("all") === "1" && staffCan(role, "settings");
  const t = ymdInTz("Asia/Jakarta");
  const week = new Date(Date.parse(`${t}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
  const out: { today: string; revisions?: Revision[]; followups?: FollowUp[]; followups_error?: boolean; alerts?: AlertCount[]; mentions?: Mention[] } = { today: t };

  if (staffCan(role, "content")) {
    const { results } = await c.env.DB.prepare(
      `SELECT m.id, g.title, cl.name AS client_name, u.name AS by_name, m.created_at, g.project_id, d.task_id
       FROM mentions m JOIN pages g ON g.id=m.page_id LEFT JOIN documents d ON d.page_id=g.id LEFT JOIN clients cl ON cl.id=g.client_id LEFT JOIN users u ON u.id=m.by_user_id
       WHERE m.user_id=? AND m.seen_at IS NULL${scopeSql(user, "g.client_id")} ORDER BY m.id DESC LIMIT 50`
    ).bind(user.id).all<Mention>();
    out.mentions = results;
  }

  if (staffCan(role, "approvals")) {
    const { results } = await c.env.DB.prepare(
      `SELECT r.id, r.client_id, cl.name AS client_name, r.title, r.version, r.updated_at, u.name AS created_by_name
       FROM approval_requests r JOIN clients cl ON cl.id=r.client_id LEFT JOIN users u ON u.id=r.created_by
       WHERE r.status='changes_requested'${all ? "" : " AND r.created_by=?"}${scopeSql(user, "r.client_id")}
       ORDER BY r.updated_at LIMIT 100`
    ).bind(...(all ? [] : [user.id])).all<Revision>();
    out.revisions = results;
  }

  if (staffCan(role, "crm")) {
    const { results } = await c.env.DB.prepare(
      `SELECT t.id, t.wa_account_id, t.phone, t.title, t.due_date, a.name AS assignee_name
       FROM crm_tasks t LEFT JOIN users a ON a.id=t.assignee_user_id
       WHERE t.done_at IS NULL AND t.due_date IS NOT NULL AND t.due_date <= ?${all ? "" : " AND t.assignee_user_id=?"}
       ORDER BY t.due_date, t.id LIMIT 200`
    ).bind(...(all ? [week] : [week, user.id])).all<Omit<FollowUp, "overdue">>();
    let list = results;
    // Someone moved off a brand keeps old follow-ups on its number: show only numbers they may still use (the CRM's own rule).
    if (user.client_ids !== null && list.length) {
      const base = c.env.WA_GATEWAY_URL?.replace(/\/$/, "");
      try {
        if (!base || !c.env.WA_GATEWAY_TOKEN) throw new Error("gateway");
        const ok = new Set(accountsOf(user, await gatewayAccounts(base, c.env.WA_GATEWAY_TOKEN)).map((a) => a.id));
        list = list.filter((x) => ok.has(x.wa_account_id));
      } catch {
        list = [];
        out.followups_error = true;
      }
    }
    out.followups = list.map((x) => ({ ...x, overdue: x.due_date < t }));
  }

  if (staffCan(role, "ads")) {
    const { results } = await c.env.DB.prepare(
      `SELECT a.client_id, cl.name AS client_name, COUNT(*) AS open
       FROM alerts al JOIN ad_accounts a ON a.id=al.ad_account_id JOIN clients cl ON cl.id=a.client_id
       WHERE al.acknowledged=0 AND al.type NOT IN ('zero_results','cpr_spike')${scopeSql(user, "a.client_id")}
       GROUP BY a.client_id ORDER BY open DESC, cl.name LIMIT 100`
    ).all<AlertCount>();
    out.alerts = results;
  }

  return c.json(out);
});

/** Mark my mentions seen: the ones named in `ids`, or all of mine when none are given. */
myWork.post("/mentions/seen", async (c) => {
  const b: any = await c.req.json().catch(() => null);
  const ids: number[] = Array.isArray(b?.ids) ? b.ids.filter((x: unknown): x is number => Number.isInteger(x)).slice(0, 100) : [];
  const r = ids.length
    ? await c.env.DB.prepare(`UPDATE mentions SET seen_at=datetime('now') WHERE user_id=? AND seen_at IS NULL AND id IN (${ids.map(() => "?").join(",")})`).bind(c.get("user").id, ...ids).run()
    : await c.env.DB.prepare("UPDATE mentions SET seen_at=datetime('now') WHERE user_id=? AND seen_at IS NULL").bind(c.get("user").id).run();
  return c.json({ seen: r.meta.changes ?? 0 });
});

export default myWork;
