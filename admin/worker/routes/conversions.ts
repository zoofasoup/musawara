// Offline conversions. The browser parses the file, hashes identifiers and
// computes a deterministic row_key per sale; this side keeps the ledger that
// makes double-sending impossible:
//   - rows are claimed with INSERT ... ON CONFLICT, only a brand-new row (or a
//     row that previously FAILED) is ever sent;
//   - a row goes 'pending' -> 'sending' before the request and 'sent' only after
//     Meta confirms it; if we never learn the outcome it stays 'sending'
//     ("uncertain") and is never resent automatically.

import { Hono } from "hono";
import { encryptString } from "../lib/secretbox";
import { canDelete, planEdit } from "../lib/saleEdit";
import { HEX64, saveSales, todayWib, validateSale } from "../lib/sales";
import { syncKey } from "../lib/sheetSync";
import { CAPI_TOKEN_KEY, getCapiToken, SEND_CHUNK } from "../lib/capi";
import { ACTION_SOURCES, markSalesSent, sendEventRows, validateRow, type InRow } from "../lib/capiSend";
import { fetchAccountInfo, getMetaToken, metaGetAll } from "../lib/meta";
import { loadDest, planSaved, sendSaved } from "../lib/savedSend";
import { ymdWib } from "../../src/lib/conversions.ts";
import { canReachClient, reachClient, reachVia, requirePerm, scopeSql } from "../middleware";
import type { Env, Vars } from "../types";

const conv = new Hono<{ Bindings: Env; Variables: Vars }>();

const UNCERTAIN_AFTER_MIN = 10;

// ------------------------------------------------------------------ settings & token
conv.get("/settings", async (c) => {
  const [rows, token] = await Promise.all([
    c.env.DB.prepare(`SELECT * FROM capi_settings WHERE 1=1${scopeSql(c.get("user"), "client_id")}`).all(),
    getCapiToken(c.env),
  ]);
  return c.json({ settings: rows.results, tokenConfigured: Boolean(token), actionSources: ACTION_SOURCES });
});

conv.put("/settings/:clientId", reachClient("clientId"), async (c) => {
  const { dataset_id, action_source, event_name, currency } = await c.req.json().catch(() => ({}));
  if (dataset_id != null && !/^\d{5,20}$/.test(String(dataset_id))) return c.json({ error: "Dataset ID must be the numeric ID from Events Manager" }, 400);
  if (action_source && !ACTION_SOURCES.includes(action_source)) return c.json({ error: "Unknown action source" }, 400);
  if (currency && !/^[A-Z]{3}$/.test(currency)) return c.json({ error: "Currency must be a 3-letter code" }, 400);
  await c.env.DB.prepare(
    `INSERT INTO capi_settings (client_id, dataset_id, action_source, event_name, currency)
     VALUES (?, ?, COALESCE(?, 'physical_store'), COALESCE(?, 'Purchase'), COALESCE(?, 'IDR'))
     ON CONFLICT(client_id) DO UPDATE SET
       dataset_id=excluded.dataset_id,
       action_source=COALESCE(?, capi_settings.action_source),
       event_name=COALESCE(?, capi_settings.event_name),
       currency=COALESCE(?, capi_settings.currency)`
  )
    .bind(c.req.param("clientId"), dataset_id ? String(dataset_id) : null, action_source ?? null, event_name ?? null, currency ?? null, action_source ?? null, event_name ?? null, currency ?? null)
    .run();
  return c.json({ ok: true });
});

conv.post("/token", requirePerm("settings"), async (c) => {
  const { token } = await c.req.json().catch(() => ({}));
  if (!token || typeof token !== "string") return c.json({ error: "Token is required" }, 400);
  const enc = await encryptString(c.env.JWT_SECRET, token.trim());
  await c.env.DB.prepare(
    "INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value"
  )
    .bind(CAPI_TOKEN_KEY, enc)
    .run();
  return c.json({ ok: true });
});

/** Datasets (pixels) the client's first ad account can see, via the read token. */
conv.get("/datasets", async (c) => {
  const clientId = Number(c.req.query("client_id"));
  if (!canReachClient(c.get("user"), clientId)) return c.json({ error: "Forbidden" }, 403);
  const account = await c.env.DB.prepare("SELECT meta_account_id FROM ad_accounts WHERE client_id=? ORDER BY id LIMIT 1")
    .bind(clientId)
    .first<{ meta_account_id: string }>();
  if (!account) return c.json({ datasets: [] });
  if (!(await getMetaToken(c.env))) return c.json({ error: "No Meta read token configured." }, 400);
  try {
    const id = account.meta_account_id.startsWith("act_") ? account.meta_account_id : `act_${account.meta_account_id}`;
    const list = await metaGetAll(c.env, `${id}/adspixels`, { fields: "id,name,last_fired_time", limit: "100" }, 3);
    return c.json({ datasets: list.map((d) => ({ id: d.id, name: d.name, last_fired_time: d.last_fired_time ?? null })) });
  } catch (e: any) {
    return c.json({ datasets: [], note: `Could not list datasets: ${e.message}` });
  }
});

// ------------------------------------------------------------------ duplicate check
/** Status of each key in the ledger: sent | failed | uncertain | pending. Unknown keys are new. */
conv.post("/check", async (c) => {
  const { dataset_id, is_test, keys } = await c.req.json().catch(() => ({}));
  if (!dataset_id || !Array.isArray(keys) || keys.length > 20000 || !keys.every((k) => HEX64.test(k))) {
    return c.json({ error: "Bad request" }, 400);
  }
  const existing: Record<string, string> = {};
  for (let i = 0; i < keys.length; i += 90) {
    const part = keys.slice(i, i + 90);
    const res = await c.env.DB.prepare(
      `SELECT row_key, status, updated_at,
              (status='sending' AND updated_at < datetime('now', ?)) AS stale
       FROM offline_events WHERE dataset_id=? AND is_test=? AND row_key IN (${part.map(() => "?").join(",")})`
    )
      .bind(`-${UNCERTAIN_AFTER_MIN} minutes`, String(dataset_id), is_test ? 1 : 0, ...part)
      .all<{ row_key: string; status: string; stale: number }>();
    for (const r of res.results) existing[r.row_key] = r.status === "sending" && r.stale ? "uncertain" : r.status;
  }
  return c.json({ existing });
});

/**
 * Who else may be sending this client's sales to Meta. This app cannot see another tool's events, and the same closing sent twice
 * (by two tools) counts twice in ads reporting, so a live send needs one of: a day up to which another tool already sent, or the
 * owner's word that no other tool sends. Kept apart from the destination so saving one never clears the other.
 */
conv.put("/settings/:clientId/sender", reachClient("clientId"), async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k);
  if (has("sent_elsewhere_until") && body.sent_elsewhere_until !== null && !/^\d{4}-\d{2}-\d{2}$/.test(String(body.sent_elsewhere_until))) return c.json({ error: "Use a date like 2026-11-30, or leave it empty" }, 400);
  if (has("no_other_sender") && typeof body.no_other_sender !== "boolean") return c.json({ error: "no_other_sender must be true or false" }, 400);
  const clientId = Number(c.req.param("clientId"));
  await c.env.DB.prepare("INSERT INTO capi_settings (client_id) VALUES (?) ON CONFLICT(client_id) DO NOTHING").bind(clientId).run();
  await c.env.DB.prepare(
    `UPDATE capi_settings SET sent_elsewhere_until=CASE WHEN ?1=1 THEN ?2 ELSE sent_elsewhere_until END, no_other_sender=CASE WHEN ?3=1 THEN ?4 ELSE no_other_sender END WHERE client_id=?5`
  ).bind(has("sent_elsewhere_until") ? 1 : 0, body.sent_elsewhere_until ?? null, has("no_other_sender") ? 1 : 0, body.no_other_sender ? 1 : 0, clientId).run();
  return c.json({ ok: true });
});

// ------------------------------------------------------------------ send what is already saved
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;
/** The range to look at: by default the last 62 days (older sales are refused by Meta anyway). */
function savedRange(from: unknown, to: unknown) {
  const today = todayWib();
  const back = new Date(Date.parse(today) - 62 * 86400_000).toISOString().slice(0, 10);
  const r = { from: from ? String(from) : back, to: to ? String(to) : today };
  return YMD_RE.test(r.from) && YMD_RE.test(r.to) && r.from <= r.to ? r : null;
}

conv.get("/saved-send", async (c) => {
  const clientId = Number(c.req.query("client_id"));
  if (!clientId) return c.json({ error: "client_id is required" }, 400);
  if (!canReachClient(c.get("user"), clientId)) return c.json({ error: "Forbidden" }, 403);
  const range = savedRange(c.req.query("from"), c.req.query("to"));
  if (!range) return c.json({ error: "Bad date range" }, 400);
  const dest = await loadDest(c.env, clientId);
  const tokenOk = Boolean(await getCapiToken(c.env));
  if (!dest) return c.json({ dest: null, tokenOk, range, test: null, live: null });
  const [test, live] = await Promise.all([planSaved(c.env, clientId, range, dest, true), planSaved(c.env, clientId, range, dest, false)]);
  return c.json({ dest, tokenOk, range, test: test.preview, live: live.preview });
});

/** Plans again from the database and sends up to a few hundred bookings. The page repeats the call while `remaining` is above zero. */
conv.post("/saved-send", async (c) => {
  const { client_id, from, to, is_test, test_event_code, batch_id } = await c.req.json().catch(() => ({}));
  const clientId = Number(client_id);
  if (!clientId) return c.json({ error: "client_id is required" }, 400);
  if (!canReachClient(c.get("user"), clientId)) return c.json({ error: "Forbidden" }, 403);
  const range = savedRange(from, to);
  if (!range) return c.json({ error: "Bad date range" }, 400);
  const dest = await loadDest(c.env, clientId);
  if (!dest) return c.json({ error: "Save the dataset as this client's default first." }, 400);
  const token = await getCapiToken(c.env);
  if (!token) return c.json({ error: "No Conversions API token configured. Add one in Settings, Meta connection." }, 400);
  const test = Boolean(is_test);
  const code = test ? String(test_event_code ?? "").trim().slice(0, 40) : "";
  if (test && !code) return c.json({ error: "A test event code is required for test sends" }, 400);
  if (!test && !dest.sent_elsewhere_until && !dest.no_other_sender) {
    return c.json({ error: "Say first whether another tool also sends these sales to Meta (a date it already sent up to, or that nothing else sends), so nothing is counted twice." }, 409);
  }
  let batchId: number | undefined;
  if (batch_id != null) {
    const b = await c.env.DB.prepare("SELECT client_id, is_test FROM offline_batches WHERE id=?").bind(Number(batch_id)).first<{ client_id: number; is_test: number }>();
    if (!b || b.client_id !== clientId || Boolean(b.is_test) !== test) return c.json({ error: "Unknown batch" }, 400);
    batchId = Number(batch_id);
  }
  return c.json(await sendSaved(c.env, token, clientId, c.get("user").id, range, dest, { on: test, code: code || null }, batchId));
});

// ------------------------------------------------------------------ batches
conv.post("/batches", async (c) => {
  const { client_id, dataset_id, filename, is_test, test_event_code } = await c.req.json().catch(() => ({}));
  if (!client_id || !/^\d{5,20}$/.test(String(dataset_id))) return c.json({ error: "Client and dataset are required" }, 400);
  if (!canReachClient(c.get("user"), Number(client_id))) return c.json({ error: "Forbidden" }, 403);
  if (is_test && !test_event_code) return c.json({ error: "A test event code is required for test sends" }, 400);
  const row = await c.env.DB.prepare(
    "INSERT INTO offline_batches (client_id, dataset_id, filename, is_test, test_event_code, created_by) VALUES (?,?,?,?,?,?) RETURNING id"
  )
    .bind(client_id, String(dataset_id), String(filename ?? "").slice(0, 200) || null, is_test ? 1 : 0, is_test ? String(test_event_code).slice(0, 40) : null, c.get("user").id)
    .first<{ id: number }>();
  return c.json({ id: row!.id });
});

/**
 * Claim and send one chunk (<= 200 rows) of an upload. Safe to call again with
 * the same rows: already-sent / in-flight / uncertain rows are skipped, and
 * only failed rows are re-queued.
 */
conv.post("/batches/:id/send", async (c) => {
  const batchId = Number(c.req.param("id"));
  const batch = await c.env.DB.prepare("SELECT * FROM offline_batches WHERE id=?").bind(batchId).first<any>();
  if (!batch) return c.json({ error: "Batch not found" }, 404);
  if (!canReachClient(c.get("user"), batch.client_id)) return c.json({ error: "Forbidden" }, 403);
  const token = await getCapiToken(c.env);
  if (!token) return c.json({ error: "No Conversions API token configured. Add one in Settings, Meta connection." }, 400);

  const { rows } = await c.req.json().catch(() => ({ rows: null }));
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > SEND_CHUNK) return c.json({ error: `Send between 1 and ${SEND_CHUNK} rows per call` }, 400);
  for (const r of rows) {
    const bad = validateRow(r);
    if (bad) return c.json({ error: `Row rejected: ${bad}` }, 400);
  }
  // Same rules as sending saved sales: a live send needs to know about other senders, nothing on or before their cutoff
  // goes again, and a sale cancelled in the app never goes, whatever the browser planned.
  let skipped = 0;
  let keep = rows as InRow[];
  if (!batch.is_test) {
    const s = await c.env.DB.prepare("SELECT sent_elsewhere_until, no_other_sender FROM capi_settings WHERE client_id=?").bind(batch.client_id)
      .first<{ sent_elsewhere_until: string | null; no_other_sender: number }>();
    if (!s?.sent_elsewhere_until && !s?.no_other_sender) {
      return c.json({ error: "Say first whether another tool also sends these sales to Meta (a date it already sent up to, or that nothing else sends), so nothing is counted twice." }, 409);
    }
    const cutoff = s.sent_elsewhere_until;
    if (cutoff) keep = keep.filter((r) => (ymdWib(r.event_time) > cutoff ? true : (skipped++, false)));
  }
  const keys = [...new Set(keep.flatMap((r) => r.sale_keys ?? []))];
  const cancelled = new Set<string>();
  for (let i = 0; i < keys.length; i += 90) {
    const part = keys.slice(i, i + 90);
    const res = await c.env.DB.prepare(
      `SELECT sale_key FROM sales WHERE client_id=? AND pay_status='cancelled' AND sale_key IN (${part.map(() => "?").join(",")})`
    ).bind(batch.client_id, ...part).all<{ sale_key: string }>();
    res.results.forEach((r) => cancelled.add(r.sale_key));
  }
  if (cancelled.size) keep = keep.filter((r) => ((r.sale_keys ?? []).some((k) => cancelled.has(k)) ? (skipped++, false) : true));
  if (keep.length === 0) return c.json({ sent: 0, failed: 0, uncertain: 0, skipped });
  const res = await sendEventRows(c.env, token, batch, keep);
  return c.json({ ...res, skipped: res.skipped + skipped });
});

/** Settle rows stuck in 'sending' after the user checked Events Manager. */
conv.post("/uncertain/resolve", requirePerm("settings"), async (c) => {
  const { dataset_id, is_test, keys, action } = await c.req.json().catch(() => ({}));
  if (!dataset_id || !Array.isArray(keys) || !keys.every((k) => HEX64.test(k)) || !["mark_sent", "retry"].includes(action)) return c.json({ error: "Bad request" }, 400);
  const status = action === "mark_sent" ? "sent" : "failed";
  if (action === "mark_sent" && !is_test) {
    for (let i = 0; i < keys.length; i += 90) {
      const part = keys.slice(i, i + 90);
      const rows = await c.env.DB.prepare(
        `SELECT client_id, row_key, sale_keys_json FROM offline_events WHERE dataset_id=? AND is_test=0 AND status='sending' AND row_key IN (${part.map(() => "?").join(",")})`
      )
        .bind(String(dataset_id), ...part)
        .all<{ client_id: number; row_key: string; sale_keys_json: string | null }>();
      for (const r of rows.results) {
        await markSalesSent(c.env, r.client_id, [{ key: r.row_key, sale_keys: r.sale_keys_json ? JSON.parse(r.sale_keys_json) : [] }]);
      }
    }
  }
  const note = action === "mark_sent" ? "Confirmed in Events Manager" : "Released for retry by an admin";
  for (let i = 0; i < keys.length; i += 90) {
    const part = keys.slice(i, i + 90);
    await c.env.DB.prepare(
      `UPDATE offline_events SET status=?, error=?, updated_at=datetime('now') WHERE dataset_id=? AND is_test=? AND status='sending' AND row_key IN (${part.map(() => "?").join(",")})`
    )
      .bind(status, note, String(dataset_id), is_test ? 1 : 0, ...part)
      .run();
  }
  return c.json({ ok: true });
});


// ------------------------------------------------------------------ sales (the dashboard's source of truth)

/** Which sale keys are already saved, and whether each reached Meta. Unknown keys are new. */
conv.post("/sales/check", async (c) => {
  const { client_id, keys } = await c.req.json().catch(() => ({}));
  if (client_id && !canReachClient(c.get("user"), Number(client_id))) return c.json({ error: "Forbidden" }, 403);
  if (!client_id || !Array.isArray(keys) || keys.length > 20000 || !keys.every((k: unknown) => typeof k === "string" && HEX64.test(k))) {
    return c.json({ error: "Bad request" }, 400);
  }
  const existing: Record<string, string> = {};
  for (let i = 0; i < keys.length; i += 90) {
    const part = keys.slice(i, i + 90);
    const res = await c.env.DB.prepare(
      `SELECT sale_key, meta_state, deleted_at, pay_status FROM sales WHERE client_id=? AND sale_key IN (${part.map(() => "?").join(",")})`
    )
      .bind(client_id, ...part)
      .all<{ sale_key: string; meta_state: string; deleted_at: string | null; pay_status: string | null }>();
    // "deleted" tells the upload not to bring a sale back that was removed by hand
    // "cancelled" (set in the app) keeps it from Meta even when the file still says paid; once sent, it stays "sent"
    for (const r of res.results) existing[r.sale_key] = r.deleted_at ? "deleted" : r.meta_state !== "sent" && r.pay_status === "cancelled" ? "cancelled" : r.meta_state;
  }
  return c.json({ existing });
});

/** Save sales for the dashboard. Re-saving a known sale updates it (price corrections, new group or contact info) and never resets "sent". */
conv.post("/sales/import", async (c) => {
  const { client_id, rows } = await c.req.json().catch(() => ({}));
  if (client_id && !canReachClient(c.get("user"), Number(client_id))) return c.json({ error: "Forbidden" }, 403);
  if (!client_id || !Array.isArray(rows) || rows.length === 0 || rows.length > 300) return c.json({ error: "Send between 1 and 300 rows per call" }, 400);
  const today = todayWib();
  for (const r of rows) {
    const bad = validateSale(r, today);
    if (bad) return c.json({ error: `Row rejected: ${bad}` }, 400);
  }
  return c.json(await saveSales(c.env, client_id, rows));
});

/** Saved sales: per-month and per-closer summaries plus the rows, filterable by month and by whether they reached Meta. Cancelled sales are listed but not counted. */
conv.get("/sales", async (c) => {
  const clientId = Number(c.req.query("client_id"));
  const state = c.req.query("state");
  const month = c.req.query("month");
  if (!clientId) return c.json({ error: "client_id is required" }, 400);
  if (!canReachClient(c.get("user"), clientId)) return c.json({ error: "Forbidden" }, 403);
  const byState = state === "dashboard" || state === "sent";
  const byMonth = month && /^\d{4}-\d{2}$/.test(month);
  const monthSql = byMonth ? "AND substr(sale_date, 1, 7) = ?" : "";
  const [months, closers, rows, sync] = await Promise.all([
    c.env.DB.prepare(
      `SELECT substr(sale_date, 1, 7) AS month,
              SUM(COALESCE(pay_status,'') <> 'cancelled') AS n,
              ROUND(SUM(CASE WHEN COALESCE(pay_status,'') <> 'cancelled' THEN value ELSE 0 END)) AS value,
              SUM(meta_state='sent' AND COALESCE(pay_status,'') <> 'cancelled') AS sent,
              SUM(pay_status='cancelled') AS cancelled
       FROM sales WHERE client_id=? AND deleted_at IS NULL GROUP BY 1 ORDER BY 1 DESC`
    ).bind(clientId).all(),
    c.env.DB.prepare(
      `SELECT COALESCE(NULLIF(consultant, ''), '(no closer)') AS closer, COUNT(*) AS n, ROUND(SUM(value)) AS value, SUM(meta_state='sent') AS sent
       FROM sales WHERE client_id=? AND deleted_at IS NULL AND COALESCE(pay_status,'') <> 'cancelled' ${monthSql}
       GROUP BY 1 ORDER BY value DESC`
    ).bind(...(byMonth ? [clientId, month] : [clientId])).all(),
    c.env.DB.prepare(
      `SELECT id, sale_date, label, value, source, consultant, meta_state, has_contact, departure_date, package_name, room_type, down_payment, pay_status, edited_at FROM sales
       WHERE client_id=? AND deleted_at IS NULL ${byState ? "AND meta_state=?" : ""} ${monthSql}
       ORDER BY sale_date DESC, id DESC LIMIT 3000`
    )
      .bind(...[clientId, ...(byState ? [state] : []), ...(byMonth ? [month] : [])])
      .all(),
    c.env.DB.prepare("SELECT value FROM app_settings WHERE key=?").bind(syncKey(clientId)).first<{ value: string }>(),
  ]);
  return c.json({ months: months.results, closers: closers.results, rows: rows.results, sheetSync: sync ? JSON.parse(sync.value) : null });
});

/** Correct one sale by hand. See lib/saleEdit.ts for what a sent sale may change. */
conv.patch("/sales/:id", reachVia("id", "SELECT client_id FROM sales WHERE id=?"), async (c) => {
  const id = Number(c.req.param("id"));
  const patch = await c.req.json().catch(() => null);
  if (!Number.isInteger(id) || !patch || typeof patch !== "object") return c.json({ error: "Bad request" }, 400);
  const sale = await c.env.DB.prepare("SELECT meta_state FROM sales WHERE id=? AND deleted_at IS NULL").bind(id).first<{ meta_state: string }>();
  if (!sale) return c.json({ error: "Sale not found" }, 404);
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const plan = planEdit(sale, patch as Record<string, unknown>, today);
  if (!plan.ok) return c.json({ error: plan.error }, plan.error.includes("sent to Meta") ? 409 : 400);
  const cols = Object.keys(plan.set);
  await c.env.DB.prepare(`UPDATE sales SET ${cols.map((k) => `${k}=?`).join(", ")}, edited_at=datetime('now'), updated_at=datetime('now') WHERE id=?`)
    .bind(...cols.map((k) => plan.set[k]), id)
    .run();
  return c.json({ ok: true });
});

/** Remove a sale that was never sent to Meta. It is kept as a tombstone so re-uploading the file does not bring it back. */
conv.delete("/sales/:id", reachVia("id", "SELECT client_id FROM sales WHERE id=?"), async (c) => {
  const id = Number(c.req.param("id"));
  const sale = await c.env.DB.prepare("SELECT meta_state FROM sales WHERE id=? AND deleted_at IS NULL").bind(id).first<{ meta_state: string }>();
  if (!sale) return c.json({ error: "Sale not found" }, 404);
  const ok = canDelete(sale);
  if (!ok.ok) return c.json({ error: ok.error }, 409);
  await c.env.DB.prepare("UPDATE sales SET deleted_at=datetime('now'), updated_at=datetime('now') WHERE id=?").bind(id).run();
  return c.json({ ok: true });
});

// ------------------------------------------------------------------ history
conv.get("/batches", async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT b.id, b.client_id, cl.name client_name, b.dataset_id, b.filename, b.is_test, b.created_at,
            COUNT(e.id) total,
            SUM(e.status='sent') sent, SUM(e.status='failed') failed, SUM(e.status='sending') uncertain,
            SUM(CASE WHEN e.status='sent' THEN COALESCE(e.value,0) ELSE 0 END) value_sent
     FROM offline_batches b
     JOIN clients cl ON cl.id=b.client_id
     LEFT JOIN offline_events e ON e.batch_id=b.id
     WHERE 1=1${scopeSql(c.get("user"), "b.client_id")}
     GROUP BY b.id ORDER BY b.id DESC LIMIT 50`
  ).all();
  return c.json({ batches: rows.results });
});

conv.get("/batches/:id/events", reachVia("id", "SELECT client_id FROM offline_batches WHERE id=?"), async (c) => {
  const status = c.req.query("status");
  const rows = await c.env.DB.prepare(
    `SELECT row_key, event_name, event_time, value, currency, order_id, status, error
     FROM offline_events WHERE batch_id=? ${status ? "AND status=?" : ""} ORDER BY id LIMIT 2000`
  )
    .bind(...(status ? [c.req.param("id"), status] : [c.req.param("id")]))
    .all();
  return c.json({ events: rows.results });
});

export default conv;
