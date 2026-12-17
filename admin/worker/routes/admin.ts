import { Hono, type Context } from "hono";
import type { AdAccountRow, Env, Vars } from "../types";
import { reachClient, reachVia, requirePerm, requireStaff, canReachClient, scopeSql } from "../middleware";
import { randomToken } from "../lib/auth";
import { encryptString } from "../lib/secretbox";
import { envForToken, fetchAccountInfo, fetchInsights, getMetaToken, validateToken } from "../lib/meta";
import { pullInsights, rederiveResults, syncAccount, syncAccounts } from "../lib/sync";
import { sheetTriggerReady, triggerSheetSync } from "../lib/sheetSync";
import { jubelioCfg, syncJubelio } from "../lib/jubelio";
import { shopeeCfg } from "../lib/shopee";
import { halfMonthChunks, isCovered, MAX_HISTORY_DAYS, mergeRanges, REACH_WINDOW_DAYS } from "../lib/history";
import { DEFAULT_ALERT_CONFIG, resolveAlertConfig, runAlertRules } from "../lib/alerts";
import { clientSparkline, clientTotals } from "../lib/metrics";
import { SECTION_COUNT, SECTION_KEYS } from "../lib/brand";
import { ONBOARDING_TEMPLATE, parseTaskInput } from "../lib/ops";
import { addDays, ymdInTz } from "../lib/dates";
import { isYmd } from "../lib/planning";
import { isClientRole, isStaffRole } from "../../shared/permissions";
import { isCrmMode } from "../../shared/mode";
import spend from "./spend";
import conversions from "./conversions";
import organic from "./organic";
import publishSetup from "./publishSetup";
import planning from "./planning";
import myWork from "./myWork";
import pages from "./pages";
import search from "./search";
import time from "./time";
import templates from "./templates";
import automations from "./automations";

const admin = new Hono<{ Bindings: Env; Variables: Vars }>();
// Every route needs a team login; the role then decides which areas open. Every area below names its feature;
// GET /clients and GET /my-work are open to every team member (scoped to their clients; my-work fills only the parts the
// role has). Add new routes to a gate.
admin.use("*", requireStaff);
const gate = (feature: Parameters<typeof requirePerm>[0], ...paths: string[]) => {
  for (const p of paths) admin.use(p, requirePerm(feature));
};
gate("ads", "/overview", "/accounts", "/accounts/*", "/alerts/*", "/clients/:id/sync");
gate("ads", "/automations", "/automations/*");
gate("spend", "/spend", "/spend/*");
gate("sales", "/conversions", "/conversions/*");
gate("content", "/organic", "/organic/*", "/publish", "/publish/*", "/plan", "/plan/*", "/pages", "/pages/*", "/time", "/time/*", "/templates", "/templates/*", "/tasks", "/tasks/*", "/clients/:id/brand/*", "/clients/:id/brand-links", "/clients/:id/brand-links/*");
gate("settings", "/token", "/token/*", "/connections", "/account-token/*", "/meta-tokens", "/meta-tokens/*", "/users", "/users/*", "/invites", "/invites/*", "/onboarding/*", "/clients/:id/onboarding", "/clients/:id/onboarding/*", "/clients/:id/share");
admin.on(["POST"], "/pages/backfill", requirePerm("settings"));
// Creating, renaming and deleting clients, and their share link, is Owner work.
admin.on(["POST"], "/clients", requirePerm("settings"));
admin.on(["PUT", "DELETE"], "/clients/:id", requirePerm("settings"));
// Rows reached by id must belong to one of the caller's clients.
admin.use("/clients/:id/*", reachClient("id"));
admin.use("/accounts/:id", reachVia("id", "SELECT client_id FROM ad_accounts WHERE id=?"));
admin.use("/accounts/:id/*", reachVia("id", "SELECT client_id FROM ad_accounts WHERE id=?"));
admin.use("/tasks/:id", reachVia("id", "SELECT client_id FROM tasks WHERE id=?"));
// Only the routes that really take an alert id: "/alerts/:id/*" also matched "/alerts/open" (id = "open"), which answered 404 to every non-Owner.
admin.use(
  "/alerts/:id/ack",
  reachVia("id", "SELECT a.client_id FROM alerts al JOIN ad_accounts a ON a.id=al.ad_account_id WHERE al.id=?")
);
admin.route("/spend", spend);
admin.route("/conversions", conversions);
admin.route("/organic", organic);
admin.route("/publish", publishSetup);
admin.route("/plan", planning);
admin.route("/my-work", myWork);
admin.route("/pages", pages);
admin.route("/search", search);
admin.route("/time", time);
admin.route("/templates", templates);
admin.route("/automations", automations);

// Friendly names for common Meta action types (result-type picker).
const ACTION_TYPE_LABELS: Record<string, string> = {
  "onsite_conversion.messaging_conversation_started_7d": "Chats Started (WhatsApp/Messenger)",
  lead: "Leads",
  purchase: "Purchases",
  "offsite_conversion.fb_pixel_lead": "Leads (Pixel)",
  "offsite_conversion.fb_pixel_purchase": "Purchases (Pixel)",
  "onsite_conversion.purchase": "Purchases (On-Facebook)",
  link_click: "Link Clicks",
  landing_page_view: "Landing Page Views",
  "onsite_conversion.lead_grouped": "Leads (On-Facebook)",
  add_to_cart: "Adds to Cart",
  initiate_checkout: "Checkouts Initiated",
  complete_registration: "Registrations",
  subscribe: "Subscriptions",
};

// ---------------------------------------------------------------- overview
admin.get("/overview", async (c) => {
  // Totals cover the chosen range (from, to), "this month" (1st to today) when none or an invalid one is given, like the
  // client pages' default; the sparkline keeps its 14-day trend.
  const today = ymdInTz("Asia/Jakarta");
  const qFrom = c.req.query("from"), qTo = c.req.query("to");
  const chosen = isYmd(qFrom) && isYmd(qTo) && qFrom <= qTo;
  const from = chosen ? qFrom : today.slice(0, 8) + "01";
  const to = chosen ? qTo : today;
  const sparkTo = addDays(today, -1);
  const sparkFrom = addDays(sparkTo, -13);

  const user = c.get("user");
  const clientRows = await c.env.DB.prepare(`SELECT * FROM clients WHERE 1=1${scopeSql(user, "id")} ORDER BY name`).all<any>();
  const cards = [];
  for (const client of clientRows.results) {
    const totals = await clientTotals(c.env, client.id, from, to);
    const spark = await clientSparkline(c.env, client.id, sparkFrom, sparkTo);
    const target = await c.env.DB.prepare(
      `SELECT MIN(s.cpr_target) t FROM account_settings s
       JOIN ad_accounts a ON a.id=s.ad_account_id WHERE a.client_id=? AND s.cpr_target > 0`
    )
      .bind(client.id)
      .first<{ t: number | null }>();
    const unack = await c.env.DB.prepare(
      `SELECT COUNT(*) n FROM alerts al JOIN ad_accounts a ON a.id=al.ad_account_id
       WHERE a.client_id=? AND al.acknowledged=0 AND al.type NOT IN ('zero_results','cpr_spike')`
    )
      .bind(client.id)
      .first<{ n: number }>();
    cards.push({
      ...client,
      totals,
      spark,
      cpr_target: target?.t ?? null,
      unacknowledged_alerts: unack?.n ?? 0,
    });
  }

  const alerts = await c.env.DB.prepare(
    `SELECT al.*, a.account_name, a.client_id, cl.name client_name,
            COALESCE(e.name, al.entity_id) entity_name
     FROM alerts al
     JOIN ad_accounts a ON a.id=al.ad_account_id
     JOIN clients cl ON cl.id=a.client_id
     LEFT JOIN entities e ON e.ad_account_id=al.ad_account_id AND e.entity_id=al.entity_id
     WHERE al.type NOT IN ('zero_results','cpr_spike')${scopeSql(user, "a.client_id")}
     ORDER BY al.created_at DESC LIMIT 20`
  ).all();

  const syncHealth = await c.env.DB.prepare(
    `SELECT a.id, a.account_name, a.meta_account_id, cl.name client_name,
            (SELECT MAX(finished_at) FROM sync_jobs j WHERE j.ad_account_id=a.id AND j.status='success') last_success,
            (SELECT status FROM sync_jobs j WHERE j.ad_account_id=a.id ORDER BY started_at DESC, id DESC LIMIT 1) last_status,
            (SELECT error FROM sync_jobs j WHERE j.ad_account_id=a.id ORDER BY started_at DESC, id DESC LIMIT 1) last_error
     FROM ad_accounts a JOIN clients cl ON cl.id=a.client_id
     WHERE a.status='active'${scopeSql(user, "a.client_id")} ORDER BY cl.name`
  ).all();

  return c.json({ range: { from, to }, clients: cards, alerts: alerts.results, syncHealth: syncHealth.results });
});

// ---------------------------------------------------------------- clients CRUD
admin.get("/clients", async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT c.*, (SELECT COUNT(*) FROM ad_accounts a WHERE a.client_id=c.id) account_count,
            (SELECT COUNT(*) FROM users u WHERE u.client_id=c.id) user_count
     FROM clients c WHERE 1=1${scopeSql(c.get("user"), "c.id")} ORDER BY c.name`
  ).all();
  return c.json({ clients: rows.results });
});

admin.post("/clients", async (c) => {
  const { name, slug, logo_url, brand_color } = await c.req.json().catch(() => ({}));
  if (!name) return c.json({ error: "Name is required" }, 400);
  const finalSlug = (slug || name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const row = await c.env.DB.prepare(
    "INSERT INTO clients (name, slug, logo_url, brand_color, share_token) VALUES (?,?,?,?,?) RETURNING *"
  )
    .bind(name, finalSlug, logo_url ?? null, brand_color ?? "#f59e0b", randomToken())
    .first();
  return c.json({ client: row });
});

// Profile photo: "" clears it; otherwise a small data URL (the admin resizes
// to ~192px before upload, so a few KB) or an https URL.
const LOGO_RE = /^(data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+|https:\/\/\S+)$/;
const validLogo = (v: unknown) => typeof v === "string" && (v === "" || (v.length <= 150_000 && LOGO_RE.test(v)));

admin.put("/clients/:id", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const { name, slug, logo_url, brand_color } = body;
  if (logo_url !== undefined && logo_url !== null && !validLogo(logo_url)) {
    return c.json({ error: "Photo must be a PNG/JPEG/WebP image under 100 KB" }, 400);
  }
  // target_cpa: a positive number sets it, null clears it, absent leaves it alone.
  const hasTarget = Object.prototype.hasOwnProperty.call(body, "target_cpa");
  const target = body.target_cpa;
  if (hasTarget && target !== null && !(typeof target === "number" && isFinite(target) && target > 0 && target < 1e11)) {
    return c.json({ error: "Target CPA must be a positive amount in Rp, or empty to clear it" }, 400);
  }
  // margin_pct: gross margin in % (above 0, below 100), null clears it, absent leaves it alone.
  const hasMargin = Object.prototype.hasOwnProperty.call(body, "margin_pct");
  const margin = body.margin_pct;
  if (hasMargin && margin !== null && !(typeof margin === "number" && isFinite(margin) && margin > 0 && margin < 100)) {
    return c.json({ error: "Margin must be a percentage above 0 and below 100, or empty to clear it" }, 400);
  }
  const row = await c.env.DB.prepare(
    `UPDATE clients SET name=COALESCE(?,name), slug=COALESCE(?,slug),
     logo_url=COALESCE(?,logo_url), brand_color=COALESCE(?,brand_color),
     target_cpa=CASE WHEN ?=1 THEN ? ELSE target_cpa END,
     margin_pct=CASE WHEN ?=1 THEN ? ELSE margin_pct END WHERE id=? RETURNING *`
  )
    .bind(name ?? null, slug ?? null, logo_url ?? null, brand_color ?? null, hasTarget ? 1 : 0, hasTarget ? target : null, hasMargin ? 1 : 0, hasMargin ? margin : null, c.req.param("id"))
    .first();
  if (!row) return c.json({ error: "Client not found" }, 404);
  return c.json({ client: row });
});

admin.delete("/clients/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM clients WHERE id=?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

/** Enable/disable/regenerate the shareable read-only link. */
admin.post("/clients/:id/share", async (c) => {
  const { enabled, regenerate } = await c.req.json().catch(() => ({}));
  const sets: string[] = [];
  const binds: any[] = [];
  if (typeof enabled === "boolean") {
    sets.push("share_enabled=?");
    binds.push(enabled ? 1 : 0);
  }
  if (regenerate) {
    sets.push("share_token=?");
    binds.push(randomToken());
  }
  if (!sets.length) return c.json({ error: "Nothing to update" }, 400);
  const row = await c.env.DB.prepare(`UPDATE clients SET ${sets.join(", ")} WHERE id=? RETURNING *`)
    .bind(...binds, c.req.param("id"))
    .first();
  if (!row) return c.json({ error: "Client not found" }, 404);
  return c.json({ client: row });
});

// ---------------------------------------------------------------- brand knowledge
admin.put("/clients/:id/brand/:section", async (c) => {
  const section = c.req.param("section");
  if (!SECTION_KEYS.has(section)) return c.json({ error: "Unknown section" }, 404);
  const { body } = await c.req.json().catch(() => ({}));
  if (typeof body !== "string" || body.length > 20_000) return c.json({ error: "Body must be text under 20,000 characters" }, 400);
  const client = await c.env.DB.prepare("SELECT id FROM clients WHERE id=?").bind(c.req.param("id")).first();
  if (!client) return c.json({ error: "Client not found" }, 404);
  await c.env.DB.prepare(
    `INSERT INTO brand_knowledge (client_id, section, body, updated_by) VALUES (?,?,?,?)
     ON CONFLICT(client_id, section) DO UPDATE SET body=excluded.body, updated_at=datetime('now'), updated_by=excluded.updated_by`
  )
    .bind(c.req.param("id"), section, body, c.get("user").name)
    .run();
  return c.json({ ok: true });
});

admin.post("/clients/:id/brand-links", async (c) => {
  const { label, url } = await c.req.json().catch(() => ({}));
  if (typeof label !== "string" || !label.trim()) return c.json({ error: "Label is required" }, 400);
  if (typeof url !== "string" || !/^https?:\/\//i.test(url)) return c.json({ error: "URL must start with http:// or https://" }, 400);
  const client = await c.env.DB.prepare("SELECT id FROM clients WHERE id=?").bind(c.req.param("id")).first();
  if (!client) return c.json({ error: "Client not found" }, 404);
  const row = await c.env.DB.prepare("INSERT INTO brand_links (client_id, label, url) VALUES (?,?,?) RETURNING id, label, url")
    .bind(c.req.param("id"), label.trim(), url.trim())
    .first();
  return c.json({ link: row });
});

admin.delete("/clients/:id/brand-links/:linkId", async (c) => {
  await c.env.DB.prepare("DELETE FROM brand_links WHERE id=? AND client_id=?")
    .bind(c.req.param("linkId"), c.req.param("id"))
    .run();
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- onboarding
async function onboardingState(c: Context<{ Bindings: Env; Variables: Vars }>, clientId: string) {
  const items = await c.env.DB.prepare(
    "SELECT id, label, done, done_at FROM onboarding_items WHERE client_id=? ORDER BY sort, id"
  )
    .bind(clientId)
    .all();
  const filled = await c.env.DB.prepare(
    "SELECT COUNT(*) n FROM brand_knowledge WHERE client_id=? AND TRIM(body) <> ''"
  )
    .bind(clientId)
    .first<{ n: number }>();
  return { items: items.results, brand: { filled: filled?.n ?? 0, total: SECTION_COUNT } };
}

admin.get("/clients/:id/onboarding", async (c) => c.json(await onboardingState(c, c.req.param("id"))));

admin.post("/clients/:id/onboarding/start", async (c) => {
  const id = c.req.param("id");
  const client = await c.env.DB.prepare("SELECT id FROM clients WHERE id=?").bind(id).first();
  if (!client) return c.json({ error: "Client not found" }, 404);
  const existing = await c.env.DB.prepare("SELECT COUNT(*) n FROM onboarding_items WHERE client_id=?").bind(id).first<{ n: number }>();
  if (!existing?.n) {
    await c.env.DB.batch(
      ONBOARDING_TEMPLATE.map((label, i) =>
        c.env.DB.prepare("INSERT INTO onboarding_items (client_id, label, sort) VALUES (?,?,?)").bind(id, label, i)
      )
    );
  }
  return c.json(await onboardingState(c, id));
});

admin.put("/onboarding/:itemId", async (c) => {
  const { done } = await c.req.json().catch(() => ({}));
  if (typeof done !== "boolean") return c.json({ error: "done must be true or false" }, 400);
  const res = await c.env.DB.prepare("UPDATE onboarding_items SET done=?, done_at=CASE WHEN ? THEN datetime('now') END WHERE id=?")
    .bind(done ? 1 : 0, done ? 1 : 0, c.req.param("itemId"))
    .run();
  if (!res.meta.changes) return c.json({ error: "Item not found" }, 404);
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- tasks (project board)
admin.get("/tasks", async (c) => {
  const clientId = c.req.query("client_id");
  const rows = await c.env.DB.prepare(
    `SELECT t.id, t.client_id, c.name client_name, t.title, t.status, t.assignee, t.due_date, t.start_date, t.project_id, pr.title project_title, t.owner_user_id, u.name owner_name
     FROM tasks t JOIN clients c ON c.id=t.client_id LEFT JOIN projects pr ON pr.id=t.project_id LEFT JOIN users u ON u.id=t.owner_user_id
     WHERE 1=1${clientId ? " AND t.client_id=?" : ""}${scopeSql(c.get("user"), "t.client_id")}
     ORDER BY t.due_date IS NULL, t.due_date, t.id`
  )
    .bind(...(clientId ? [clientId] : []))
    .all();
  return c.json({ tasks: rows.results });
});

/** A task's project must be of the same brand, and its owner a team member. Choosing an owner also keeps the old name field in step. */
async function checkTaskLinks(db: D1Database, clientId: number, v: { project_id?: number | null; owner_user_id?: number | null; assignee?: string | null }): Promise<string | null> {
  if (v.project_id != null && !(await db.prepare("SELECT id FROM projects WHERE id=? AND client_id=?").bind(v.project_id, clientId).first())) return "That project does not belong to this client.";
  if (v.owner_user_id !== undefined) {
    if (v.owner_user_id === null) v.assignee = null;
    else {
      const u = await db.prepare("SELECT name FROM users WHERE id=? AND role='admin'").bind(v.owner_user_id).first<{ name: string }>();
      if (!u) return "Owner must be a team member.";
      v.assignee = u.name;
    }
  }
  return null;
}

admin.post("/tasks", async (c) => {
  const parsed = parseTaskInput(await c.req.json().catch(() => ({})), false);
  if ("error" in parsed) return c.json({ error: parsed.error }, 400);
  const v = parsed.value;
  if (!canReachClient(c.get("user"), Number(v.client_id))) return c.json({ error: "Forbidden" }, 403);
  const client = await c.env.DB.prepare("SELECT id FROM clients WHERE id=?").bind(v.client_id).first();
  if (!client) return c.json({ error: "Client not found" }, 404);
  const bad = await checkTaskLinks(c.env.DB, Number(v.client_id), v);
  if (bad) return c.json({ error: bad }, 400);
  const task = await c.env.DB.prepare(
    "INSERT INTO tasks (client_id, title, status, assignee, due_date, start_date, project_id, owner_user_id) VALUES (?,?,?,?,?,?,?,?) RETURNING *"
  )
    .bind(v.client_id, v.title, v.status ?? "todo", v.assignee ?? null, v.due_date ?? null, v.start_date ?? null, v.project_id ?? null, v.owner_user_id ?? null)
    .first();
  return c.json({ task });
});

admin.put("/tasks/:id", async (c) => {
  const parsed = parseTaskInput(await c.req.json().catch(() => ({})), true);
  if ("error" in parsed) return c.json({ error: parsed.error }, 400);
  const current = await c.env.DB.prepare("SELECT client_id, start_date, due_date FROM tasks WHERE id=?").bind(c.req.param("id")).first<{ client_id: number; start_date: string | null; due_date: string | null }>();
  if (!current) return c.json({ error: "Task not found" }, 404);
  const start = parsed.value.start_date !== undefined ? parsed.value.start_date : current.start_date;
  const due = parsed.value.due_date !== undefined ? parsed.value.due_date : current.due_date;
  if (start && due && start > due) return c.json({ error: "A task cannot start after it is due" }, 400);
  const bad = await checkTaskLinks(c.env.DB, current.client_id, parsed.value);
  if (bad) return c.json({ error: bad }, 400);
  const entries = Object.entries(parsed.value).filter(([k]) => k !== "client_id");
  if (!entries.length) return c.json({ error: "Nothing to update" }, 400);
  const task = await c.env.DB.prepare(
    `UPDATE tasks SET ${entries.map(([k]) => `${k}=?`).join(", ")}, updated_at=datetime('now') WHERE id=? RETURNING *`
  )
    .bind(...entries.map(([, v]) => v), c.req.param("id"))
    .first();
  if (!task) return c.json({ error: "Task not found" }, 404);
  return c.json({ task });
});

admin.delete("/tasks/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM tasks WHERE id=?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- ad accounts
admin.get("/accounts", async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT a.*, cl.name client_name,
            s.primary_result_type, s.primary_result_label, s.monthly_budget_idr, s.cpr_target, s.alert_config_json,
            (SELECT MAX(finished_at) FROM sync_jobs j WHERE j.ad_account_id=a.id AND j.status='success') last_success,
            (SELECT started_at FROM sync_jobs j WHERE j.ad_account_id=a.id ORDER BY started_at DESC, id DESC LIMIT 1) last_attempt,
            (SELECT status FROM sync_jobs j WHERE j.ad_account_id=a.id ORDER BY started_at DESC, id DESC LIMIT 1) last_status,
            (SELECT rows_upserted FROM sync_jobs j WHERE j.ad_account_id=a.id ORDER BY started_at DESC, id DESC LIMIT 1) last_rows,
            (SELECT error FROM sync_jobs j WHERE j.ad_account_id=a.id ORDER BY started_at DESC, id DESC LIMIT 1) last_error,
            (SELECT MIN(date) FROM insights_daily i WHERE i.ad_account_id=a.id AND i.level='campaign') data_from,
            (SELECT MAX(date) FROM insights_daily i WHERE i.ad_account_id=a.id AND i.level='campaign') data_to,
            (SELECT COUNT(DISTINCT date) FROM insights_daily i WHERE i.ad_account_id=a.id AND i.level='campaign') data_days,
            (SELECT COUNT(*) FROM entities e WHERE e.ad_account_id=a.id AND e.level='campaign') campaigns,
            a.token_id, (SELECT label FROM meta_tokens t WHERE t.id=a.token_id) token_label
     FROM ad_accounts a
     JOIN clients cl ON cl.id=a.client_id
     LEFT JOIN account_settings s ON s.ad_account_id=a.id
     WHERE 1=1${scopeSql(c.get("user"), "a.client_id")}
     ORDER BY cl.name, a.account_name`
  ).all();
  return c.json({ accounts: rows.results, defaults: DEFAULT_ALERT_CONFIG });
});

/** Recent sync runs for one account (admin "sync history"). */
admin.get("/accounts/:id/sync-jobs", async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT id, started_at, finished_at, status, rows_upserted, error
     FROM sync_jobs WHERE ad_account_id=? ORDER BY started_at DESC, id DESC LIMIT 10`
  )
    .bind(c.req.param("id"))
    .all();
  return c.json({ jobs: rows.results });
});

/** Connect an account: validate the ID against the Meta API when a token is configured. */
admin.post("/accounts", async (c) => {
  const { client_id, meta_account_id, token_id: wantedToken } = await c.req.json().catch(() => ({}));
  if (!client_id || !meta_account_id) return c.json({ error: "client_id and meta_account_id are required" }, 400);
  if (!canReachClient(c.get("user"), Number(client_id))) return c.json({ error: "Forbidden" }, 403);
  // Choosing another token than the shared one is Owner work (the tokens are managed under Configuration).
  const tokenId = wantedToken && c.get("user").staff_role === "owner" ? Number(wantedToken) : null;
  if (tokenId && !(await c.env.DB.prepare("SELECT 1 FROM meta_tokens WHERE id=?").bind(tokenId).first())) return c.json({ error: "Unknown Meta token" }, 400);
  const env = await envForToken(c.env, tokenId);

  let name: string | null = null;
  let currency = "IDR";
  let timezone = "Asia/Jakarta";
  let validated = false;
  if (await getMetaToken(env)) {
    try {
      const info = await fetchAccountInfo(env, String(meta_account_id));
      name = info.name ?? null;
      currency = info.currency ?? currency;
      timezone = info.timezone_name ?? timezone;
      validated = true;
    } catch (e: any) {
      return c.json({ error: `Meta API rejected this account ID: ${e.message}` }, 400);
    }
  }

  const normalized = String(meta_account_id).replace(/^act_/, "");
  const row = await c.env.DB.prepare(
    "INSERT INTO ad_accounts (client_id, meta_account_id, account_name, currency, timezone, token_id) VALUES (?,?,?,?,?,?) RETURNING *"
  )
    .bind(client_id, `act_${normalized}`, name, currency, timezone, tokenId)
    .first<any>();
  await c.env.DB.prepare("INSERT INTO account_settings (ad_account_id) VALUES (?)").bind(row.id).run();
  return c.json({ account: row, validated });
});

admin.put("/accounts/:id/settings", async (c) => {
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => ({}));
  const resultTypeChanged = body.primary_result_type !== undefined;
  await c.env.DB.prepare(
    `INSERT INTO account_settings (ad_account_id, primary_result_type, primary_result_label, monthly_budget_idr, cpr_target, alert_config_json)
     VALUES (?,?,?,?,?,?)
     ON CONFLICT(ad_account_id) DO UPDATE SET
       primary_result_type=COALESCE(excluded.primary_result_type, account_settings.primary_result_type),
       primary_result_label=COALESCE(excluded.primary_result_label, account_settings.primary_result_label),
       monthly_budget_idr=COALESCE(excluded.monthly_budget_idr, account_settings.monthly_budget_idr),
       cpr_target=COALESCE(excluded.cpr_target, account_settings.cpr_target),
       alert_config_json=COALESCE(excluded.alert_config_json, account_settings.alert_config_json)`
  )
    .bind(
      id,
      body.primary_result_type ?? null,
      body.primary_result_label ?? null,
      body.monthly_budget_idr ?? null,
      body.cpr_target ?? null,
      body.alert_config_json ?? null
    )
    .run();
  // Changing what counts as a "result" re-derives history from stored actions_json.
  let rederived = 0;
  if (resultTypeChanged) rederived = await rederiveResults(c.env, id);
  const settings = await c.env.DB.prepare("SELECT * FROM account_settings WHERE ad_account_id=?").bind(id).first();
  return c.json({ settings, rederived, effective_alerts: resolveAlertConfig(settings as any) });
});

admin.delete("/accounts/:id", async (c) => {
  await c.env.DB.prepare("UPDATE ad_accounts SET status='archived' WHERE id=?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

/**
 * Result-type picker data: distinct action types actually present in this
 * account's recent insights (stored actions_json first, live API sample as
 * fallback) — the admin never has to guess strings.
 */
admin.get("/accounts/:id/action-types", async (c) => {
  const id = Number(c.req.param("id"));
  const counts = new Map<string, { count: number; total: number }>();
  const ingest = (actions: Array<{ action_type: string; value: any }>) => {
    for (const a of actions ?? []) {
      const cur = counts.get(a.action_type) ?? { count: 0, total: 0 };
      cur.count += 1;
      cur.total += Number(a.value) || 0;
      counts.set(a.action_type, cur);
    }
  };

  const rows = await c.env.DB.prepare(
    "SELECT actions_json FROM insights_daily WHERE ad_account_id=? AND actions_json IS NOT NULL ORDER BY date DESC LIMIT 500"
  )
    .bind(id)
    .all<{ actions_json: string }>();
  for (const r of rows.results) {
    try {
      ingest(JSON.parse(r.actions_json));
    } catch {
      /* skip bad rows */
    }
  }

  if (counts.size === 0 && (await getMetaToken(c.env))) {
    const account = await c.env.DB.prepare("SELECT * FROM ad_accounts WHERE id=?").bind(id).first<AdAccountRow>();
    if (account) {
      const until = ymdInTz(account.timezone);
      const sample = await fetchInsights(await envForToken(c.env, account.token_id).catch(() => c.env), account.meta_account_id, "campaign", addDays(until, -27), until).catch(
        () => []
      );
      for (const r of sample) ingest(r.actions);
    }
  }

  const actionTypes = [...counts.entries()]
    .map(([type, v]) => ({ type, label: ACTION_TYPE_LABELS[type] ?? type, days_seen: v.count, total: v.total }))
    .sort((a, b) => b.total - a.total);
  return c.json({ actionTypes });
});

/** Manual "Sync now" with a 10-minute cooldown. */
admin.post("/accounts/:id/sync", async (c) => {
  const id = Number(c.req.param("id"));
  const account = await c.env.DB.prepare("SELECT * FROM ad_accounts WHERE id=?").bind(id).first<AdAccountRow>();
  if (!account) return c.json({ error: "Account not found" }, 404);
  if (!(await getMetaToken(c.env))) {
    return c.json({ error: "No Meta access token configured. Add one in Settings → Meta Token." }, 400);
  }
  const recent = await c.env.DB.prepare(
    "SELECT id FROM sync_jobs WHERE ad_account_id=? AND status IN ('running','success') AND started_at > datetime('now','-10 minutes')"
  )
    .bind(id)
    .first();
  if (recent) return c.json({ error: "A sync ran less than 10 minutes ago. Please wait a bit." }, 429);
  try {
    const result = await syncAccount(c.env, account);
    return c.json({ ok: true, ...result });
  } catch (e: any) {
    return c.json({ error: `Sync failed: ${e.message}` }, 502);
  }
});

/**
 * "Sync now" for one client: the light 2-day Meta pull of its active ad accounts (what the hourly cron
 * does) and, when the closing sheet is connected, a request for the sheet to push right away.
 * Runs in the background; the page reloads a little later.
 */
admin.post("/clients/:id/sync", async (c) => {
  const clientId = Number(c.req.param("id"));
  if (!Number.isInteger(clientId)) return c.json({ error: "Bad client id" }, 400);
  const token = await getMetaToken(c.env);
  const accounts = token
    ? (await c.env.DB.prepare("SELECT * FROM ad_accounts WHERE client_id=? AND status='active'").bind(clientId).all<AdAccountRow>()).results
    : [];
  const sheet = await sheetTriggerReady(c.env, clientId);
  const jubelio = jubelioCfg(c.env);
  const orders = jubelio?.clientId === clientId;
  if (accounts.length === 0 && !sheet && !orders) {
    return c.json({ error: token ? "This client has no active ad account." : "No Meta access token configured. Add one in Settings → Meta Token." }, 400);
  }
  if (accounts.length > 0) {
    const running = await c.env.DB.prepare(
      "SELECT id FROM sync_jobs WHERE status='running' AND started_at > datetime('now','-10 minutes') AND ad_account_id IN (SELECT id FROM ad_accounts WHERE client_id=?) LIMIT 1"
    )
      .bind(clientId)
      .first();
    if (running) return c.json({ error: "A sync is already running. Please wait a minute." }, 429);
  }
  // Each source records its own failure, so one failing never stops the others.
  c.executionCtx.waitUntil(Promise.allSettled([syncAccounts(c.env, accounts, true), sheet ? triggerSheetSync(c.env) : null, orders ? syncJubelio(c.env, jubelio!) : null]));
  return c.json({ ok: true, started: true, ads: accounts.length > 0, sheet, orders }, 202);
});

/**
 * History backfill. The admin UI asks for a plan (half-month chunks, with the
 * already-final ones marked covered), then posts only the missing chunks, one
 * per call, so a Worker request stays short and a failure loses one chunk.
 * Meta keeps ~37 months of insights; reach per day only ~13 months.
 */
async function loadCoverage(env: Env, accountId: number) {
  const rows = await env.DB.prepare("SELECT date_from, date_to FROM insights_coverage WHERE ad_account_id=?")
    .bind(accountId)
    .all<{ date_from: string; date_to: string }>();
  return mergeRanges(rows.results);
}

admin.get("/accounts/:id/history-plan", async (c) => {
  const account = await c.env.DB.prepare("SELECT * FROM ad_accounts WHERE id=?")
    .bind(c.req.param("id"))
    .first<AdAccountRow>();
  if (!account) return c.json({ error: "Account not found" }, 404);
  const today = ymdInTz(account.timezone);
  const range = c.req.query("range") ?? "13m";
  const limit = addDays(today, -MAX_HISTORY_DAYS);
  let from: string;
  if (range === "all") {
    if (!(await getMetaToken(c.env))) return c.json({ error: "No Meta access token configured." }, 400);
    let created: string | null = null;
    try {
      const info = await fetchAccountInfo(await envForToken(c.env, account.token_id), account.meta_account_id);
      created = typeof info?.created_time === "string" ? info.created_time.slice(0, 10) : null;
    } catch (e: any) {
      return c.json({ error: `Could not read the account's creation date: ${e.message}` }, 502);
    }
    from = created && created > limit ? created : limit;
  } else {
    const months = range === "3m" ? 2 : 12;
    const [y, m] = today.split("-").map(Number);
    from = new Date(Date.UTC(y, m - 1 - months, 1)).toISOString().slice(0, 10);
  }
  const merged = await loadCoverage(c.env, account.id);
  const chunks = halfMonthChunks(from, today).map((ch) => ({ ...ch, covered: isCovered(ch, merged, today) }));
  const reachCutoff = addDays(today, -REACH_WINDOW_DAYS);
  return c.json({
    from,
    to: today,
    chunks,
    covered: chunks.filter((ch) => ch.covered).length,
    reach_limited_before: reachCutoff,
    capped_by_meta: from === limit,
  });
});

admin.post("/accounts/:id/backfill", async (c) => {
  const account = await c.env.DB.prepare("SELECT * FROM ad_accounts WHERE id=?")
    .bind(c.req.param("id"))
    .first<AdAccountRow>();
  if (!account) return c.json({ error: "Account not found" }, 404);
  if (!(await getMetaToken(c.env))) return c.json({ error: "No Meta access token configured." }, 400);
  const { since, until, force } = await c.req.json().catch(() => ({}));
  const ymd = /^\d{4}-\d{2}-\d{2}$/;
  if (!ymd.test(since) || !ymd.test(until) || since > until) return c.json({ error: "Invalid date range" }, 400);
  const today = ymdInTz(account.timezone);
  const end = until > today ? today : until;
  if (since < addDays(today, -MAX_HISTORY_DAYS)) return c.json({ error: "Meta only keeps about 37 months of insights" }, 400);
  if (since > end || end > addDays(since, 30)) return c.json({ error: "Range must be 31 days or less" }, 400);
  if (!force && isCovered({ since, until: end }, await loadCoverage(c.env, account.id), today)) {
    return c.json({ ok: true, skipped: true, since, until: end });
  }
  const withReach = since >= addDays(today, -REACH_WINDOW_DAYS);
  try {
    const rows = await pullInsights(c.env, account, since, end, withReach);
    return c.json({ ok: true, rows, since, until: end, withReach });
  } catch (e: any) {
    return c.json({ error: `Backfill failed for ${since}: ${e.message}` }, 502);
  }
});

/** Recompute anomaly alerts from current data (no Meta fetch). */
admin.post("/accounts/:id/recompute-alerts", async (c) => {
  const account = await c.env.DB.prepare("SELECT * FROM ad_accounts WHERE id=?")
    .bind(c.req.param("id"))
    .first<AdAccountRow>();
  if (!account) return c.json({ error: "Account not found" }, 404);
  const created = await runAlertRules(c.env, account);
  return c.json({ ok: true, created });
});

// ---------------------------------------------------------------- alerts
/** The top-bar bell: how many alerts nobody has acknowledged yet (same rule as the Home overview) and the latest few. */
admin.get("/alerts/open", async (c) => {
  const user = c.get("user");
  const rule = `al.acknowledged=0 AND al.type NOT IN ('zero_results','cpr_spike')${scopeSql(user, "a.client_id")}`;
  const count = await c.env.DB.prepare(
    `SELECT COUNT(*) n FROM alerts al JOIN ad_accounts a ON a.id=al.ad_account_id WHERE ${rule}`
  ).first<{ n: number }>();
  const alerts = await c.env.DB.prepare(
    `SELECT al.id, al.type, al.severity, al.message, al.created_at, a.client_id, cl.name client_name,
            COALESCE(e.name, al.entity_id) entity_name, al.entity_id
     FROM alerts al
     JOIN ad_accounts a ON a.id=al.ad_account_id
     JOIN clients cl ON cl.id=a.client_id
     LEFT JOIN entities e ON e.ad_account_id=al.ad_account_id AND e.entity_id=al.entity_id
     WHERE ${rule} ORDER BY al.created_at DESC LIMIT 6`
  ).all();
  return c.json({ count: count?.n ?? 0, alerts: alerts.results });
});
admin.post("/alerts/:id/ack", async (c) => {
  await c.env.DB.prepare("UPDATE alerts SET acknowledged=1 WHERE id=?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- users & invites (Owner only)
admin.get("/users", async (c) => {
  const users = await c.env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.role, u.client_id, u.staff_role, u.client_role, u.two_factor_enabled, u.created_at, c.name client_name,
            (SELECT group_concat(uc.client_id) FROM user_clients uc WHERE uc.user_id=u.id) assigned
     FROM users u LEFT JOIN clients c ON c.id=u.client_id ORDER BY u.created_at`
  ).all<any>();
  const invites = await c.env.DB.prepare(
    `SELECT i.id, i.token, i.email, i.role, i.staff_role, i.client_role, i.client_id, i.client_ids_json, i.created_at, c.name client_name
     FROM invites i LEFT JOIN clients c ON c.id=i.client_id WHERE i.used=0 ORDER BY i.created_at DESC`
  ).all<any>();
  const ids = (v: string | null) => (v ? v.split(",").map(Number) : []);
  return c.json({
    users: users.results.map(({ assigned, ...u }) => ({ ...u, client_ids: u.staff_role === "owner" ? null : ids(assigned) })),
    invites: invites.results.map(({ client_ids_json, ...i }) => ({ ...i, client_ids: i.staff_role && i.staff_role !== "owner" ? safeIds(client_ids_json) : null })),
  });
});

/** Client ids from a request body or stored JSON: whole numbers of clients that exist, no repeats. */
function safeIds(raw: unknown): number[] {
  let v: unknown = raw;
  if (typeof raw === "string") {
    try {
      v = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  return Array.isArray(v) ? [...new Set(v.filter((n): n is number => Number.isSafeInteger(n) && n > 0))] : [];
}

async function existingClientIds(c: Context<{ Bindings: Env; Variables: Vars }>, ids: number[]): Promise<number[]> {
  if (!ids.length) return [];
  const r = await c.env.DB.prepare(`SELECT id FROM clients WHERE id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all<{ id: number }>();
  return r.results.map((x) => x.id);
}

/** A CRM copy has one internal `clients` row standing for the business; its CRM staff are always assigned to it. */
async function businessClientIds(c: Context<{ Bindings: Env; Variables: Vars }>): Promise<number[]> {
  const row = await c.env.DB.prepare("SELECT id FROM clients ORDER BY id LIMIT 1").first<{ id: number }>();
  return row ? [row.id] : [];
}
const crmRole = (v: unknown) => v === "owner" || v === "crm";

admin.post("/invites", async (c) => {
  const { email, audience, staff_role, client_role, client_id, client_ids } = await c.req.json().catch(() => ({}));
  const crmOnly = isCrmMode(c.env.APP_MODE);
  if (crmOnly && (audience === "client" || !crmRole(staff_role))) return c.json({ error: "Pick Owner or CRM" }, 400);
  const token = randomToken();
  if (audience === "client") {
    if (!isClientRole(client_role)) return c.json({ error: "Pick a client role (viewer or approver)" }, 400);
    if (!(await existingClientIds(c, [Number(client_id)])).length) return c.json({ error: "Pick the client this login is for" }, 400);
    await c.env.DB.prepare("INSERT INTO invites (token, email, role, client_role, client_id) VALUES (?,?,'client',?,?)").bind(token, email ?? null, client_role, Number(client_id)).run();
  } else {
    if (!isStaffRole(staff_role)) return c.json({ error: "Pick a team role" }, 400);
    let assigned: number[] = [];
    if (staff_role !== "owner") {
      assigned = crmOnly ? await businessClientIds(c) : await existingClientIds(c, safeIds(client_ids));
      if (!assigned.length) return c.json({ error: "Assign at least one client to this team member" }, 400);
    }
    await c.env.DB.prepare("INSERT INTO invites (token, email, role, staff_role, client_ids_json) VALUES (?,?,'admin',?,?)")
      .bind(token, email ?? null, staff_role, staff_role === "owner" ? null : JSON.stringify(assigned))
      .run();
  }
  return c.json({ token, path: `/invite/${token}` });
});

admin.delete("/invites/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM invites WHERE id=?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

/** The last Owner must always remain, or nobody could manage the team any more. */
async function ownerCount(c: Context<{ Bindings: Env; Variables: Vars }>) {
  return (await c.env.DB.prepare("SELECT COUNT(*) n FROM users WHERE role='admin' AND staff_role='owner'").first<{ n: number }>())?.n ?? 0;
}

/** Change a team member's role and which clients they see, or a client login's role (viewer / approver). */
admin.put("/users/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const { staff_role, client_role, client_ids } = await c.req.json().catch(() => ({}));
  const target = await c.env.DB.prepare("SELECT id, role, staff_role FROM users WHERE id=?").bind(id).first<{ id: number; role: string; staff_role: string | null }>();
  if (!target) return c.json({ error: "User not found" }, 404);
  const crmOnly = isCrmMode(c.env.APP_MODE);
  if (crmOnly && target.role === "client") return c.json({ error: "Client logins are not part of this product" }, 400);
  if (crmOnly && !crmRole(staff_role)) return c.json({ error: "Pick Owner or CRM" }, 400);
  if (target.role === "client") {
    if (!isClientRole(client_role)) return c.json({ error: "Pick a client role (viewer or approver)" }, 400);
    await c.env.DB.prepare("UPDATE users SET client_role=? WHERE id=?").bind(client_role, id).run();
    return c.json({ ok: true });
  }
  if (!isStaffRole(staff_role)) return c.json({ error: "Pick a team role" }, 400);
  if (target.staff_role === "owner" && staff_role !== "owner" && (id === c.get("user").id || (await ownerCount(c)) <= 1)) {
    return c.json({ error: "There must always be at least one Owner. Make someone else an Owner first." }, 400);
  }
  let assigned: number[] = [];
  if (staff_role !== "owner") {
    assigned = crmOnly ? await businessClientIds(c) : await existingClientIds(c, safeIds(client_ids));
    if (!assigned.length) return c.json({ error: "Assign at least one client to this team member" }, 400);
  }
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE users SET staff_role=? WHERE id=?").bind(staff_role, id),
    c.env.DB.prepare("DELETE FROM user_clients WHERE user_id=?").bind(id),
    ...assigned.map((cid) => c.env.DB.prepare("INSERT INTO user_clients (user_id, client_id) VALUES (?,?)").bind(id, cid)),
  ]);
  return c.json({ ok: true });
});

/** A one-time link that lets this person choose a new password (there is no e-mail sender yet, so the Owner passes it on, like an invite). */
admin.post("/users/:id/reset-link", async (c) => {
  const id = Number(c.req.param("id"));
  const target = await c.env.DB.prepare("SELECT id, role FROM users WHERE id=?").bind(id).first<{ id: number; role: "admin" | "client" }>();
  if (!target) return c.json({ error: "User not found" }, 404);
  const token = randomToken();
  await c.env.DB.prepare("INSERT INTO verification (id, identifier, value, expiresAt, createdAt, updatedAt) VALUES (?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), `reset-password:${token}`, String(id), new Date(Date.now() + 24 * 3600_000).toISOString(), new Date().toISOString(), new Date().toISOString())
    .run();
  return c.json({ token, path: `/reset/${token}`, role: target.role });
});

/** Lost phone: remove someone's second factor and sign them out everywhere. They set it up again at the next sign-in. */
admin.post("/users/:id/reset-2fa", async (c) => {
  const id = Number(c.req.param("id"));
  if (!(await c.env.DB.prepare("SELECT id FROM users WHERE id=?").bind(id).first())) return c.json({ error: "User not found" }, 404);
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM twoFactor WHERE userId=CAST(? AS TEXT)").bind(String(id)),
    c.env.DB.prepare("UPDATE users SET two_factor_enabled=0 WHERE id=?").bind(id),
    c.env.DB.prepare("DELETE FROM session WHERE userId=?").bind(String(id)),
  ]);
  return c.json({ ok: true });
});

admin.delete("/users/:id", async (c) => {
  const id = Number(c.req.param("id"));
  if (id === c.get("user").id) return c.json({ error: "You cannot delete your own account" }, 400);
  await c.env.DB.prepare("DELETE FROM users WHERE id=?").bind(id).run();
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- Meta token
admin.get("/token/status", async (c) => {
  const hasEnvToken = Boolean(c.env.META_ACCESS_TOKEN);
  const hasDbToken = Boolean(
    await c.env.DB.prepare("SELECT 1 FROM app_settings WHERE key='meta_token_enc'").first()
  );
  if (!hasEnvToken && !hasDbToken) return c.json({ configured: false });
  const check = await validateToken(c.env);
  return c.json({ configured: true, source: hasEnvToken ? "env" : "database", ...check });
});

admin.post("/token", async (c) => {
  const { token } = await c.req.json().catch(() => ({}));
  if (!token) return c.json({ error: "Token is required" }, 400);
  const encrypted = await encryptString(c.env.JWT_SECRET, token.trim());
  await c.env.DB.prepare(
    "INSERT INTO app_settings (key, value) VALUES ('meta_token_enc', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value"
  )
    .bind(encrypted)
    .run();
  const check = await validateToken(c.env);
  if (!check.ok) return c.json({ saved: true, ...check, warning: "Token saved but /me validation failed" });
  return c.json({ saved: true, ...check });
});

/** One look at every non-Meta connection: marketplace shops, Jubelio, which client each belongs to. */
admin.get("/connections", async (c) => {
  const shops = await c.env.DB.prepare(
    "SELECT s.client_id, cl.name client_name, s.shop_id, s.synced_to, s.last_sync_at, s.last_error FROM shopee_shops s JOIN clients cl ON cl.id=s.client_id ORDER BY cl.name"
  ).all();
  const jub = jubelioCfg(c.env);
  return c.json({
    shopee: { configured: shopeeCfg(c.env) !== null, shops: shops.results },
    jubelio: { configured: jub !== null, client_id: jub?.clientId ?? null },
  });
});

// ---------------------------------------------------------------- More Meta tokens
// The shared token above stays the default. Each extra token has a label (e.g. the client's Business Manager) and an ad account
// can be set to use it. A token that accounts still use cannot be deleted.
admin.get("/meta-tokens", async (c) => {
  const rows = await c.env.DB.prepare(
    "SELECT t.id, t.label, t.created_at, (SELECT COUNT(*) FROM ad_accounts a WHERE a.token_id=t.id) account_count FROM meta_tokens t ORDER BY t.id"
  ).all<{ id: number; label: string; created_at: string; account_count: number }>();
  // ?check=0 skips the call to Meta (a picker only needs the names)
  if (c.req.query("check") === "0") return c.json({ tokens: rows.results });
  const tokens = await Promise.all(
    rows.results.map(async (t) => {
      try {
        const check = await validateToken(await envForToken(c.env, t.id));
        return { ...t, ...check };
      } catch (e: any) {
        return { ...t, ok: false, error: e.message };
      }
    })
  );
  return c.json({ tokens });
});

admin.post("/meta-tokens", async (c) => {
  const { label, token } = await c.req.json().catch(() => ({}));
  if (!String(label ?? "").trim() || !String(token ?? "").trim()) return c.json({ error: "A label and a token are required" }, 400);
  const row = await c.env.DB.prepare("INSERT INTO meta_tokens (label, token_enc) VALUES (?,?) RETURNING id")
    .bind(String(label).trim(), await encryptString(c.env.JWT_SECRET, String(token).trim()))
    .first<{ id: number }>();
  const check = await validateToken(await envForToken(c.env, row!.id));
  return c.json({ id: row!.id, saved: true, ...check });
});

admin.put("/meta-tokens/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const { label, token } = await c.req.json().catch(() => ({}));
  const exists = await c.env.DB.prepare("SELECT 1 FROM meta_tokens WHERE id=?").bind(id).first();
  if (!exists) return c.json({ error: "Token not found" }, 404);
  if (label !== undefined && String(label).trim()) await c.env.DB.prepare("UPDATE meta_tokens SET label=? WHERE id=?").bind(String(label).trim(), id).run();
  if (token !== undefined && String(token).trim()) {
    await c.env.DB.prepare("UPDATE meta_tokens SET token_enc=? WHERE id=?").bind(await encryptString(c.env.JWT_SECRET, String(token).trim()), id).run();
  }
  return c.json({ saved: true, ...(await validateToken(await envForToken(c.env, id))) });
});

admin.delete("/meta-tokens/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const used = await c.env.DB.prepare("SELECT COUNT(*) n FROM ad_accounts WHERE token_id=?").bind(id).first<{ n: number }>();
  if (used && used.n > 0) return c.json({ error: `${used.n} ad account${used.n === 1 ? " still uses" : "s still use"} this token. Move them to another token first.` }, 409);
  await c.env.DB.prepare("DELETE FROM meta_tokens WHERE id=?").bind(id).run();
  return c.json({ ok: true });
});

/** Point one ad account at a token (null = the shared default). Owner only. */
admin.put("/account-token/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const { token_id } = await c.req.json().catch(() => ({}));
  const tokenId = token_id ? Number(token_id) : null;
  if (tokenId && !(await c.env.DB.prepare("SELECT 1 FROM meta_tokens WHERE id=?").bind(tokenId).first())) return c.json({ error: "Unknown Meta token" }, 400);
  await c.env.DB.prepare("UPDATE ad_accounts SET token_id=? WHERE id=?").bind(tokenId, id).run();
  return c.json({ ok: true });
});

export default admin;
