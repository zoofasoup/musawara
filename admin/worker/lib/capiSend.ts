// The one place events leave for Meta, so a file upload and "send saved sales" share one ledger:
//   - rows are claimed with INSERT ... ON CONFLICT, only a brand-new row (or one that previously FAILED) is sent;
//   - a row goes 'pending' -> 'sending' before the request and 'sent' only after Meta confirms it; if the outcome is never
//     learned it stays 'sending' ("uncertain") and is never resent automatically.

import { HEX64 } from "./sales";
import { MAX_EVENT_AGE_DAYS, sendCapiEvents, type CapiEvent } from "./capi";
import type { Env } from "../types";

export const ACTION_SOURCES = ["physical_store", "chat", "phone_call", "email", "other", "system_generated", "business_messaging"];

export type InRow = {
  row_key: string;
  event_name: string;
  event_time: number;
  action_source: string;
  value: number | null;
  currency: string | null;
  order_id: string | null;
  num_items?: number | null;
  sale_keys?: string[] | null;
  user_data: Record<string, string[]>;
};

export type Batch = { id: number; client_id: number; dataset_id: string; is_test: number; test_event_code: string | null };

export function validateRow(r: any): string | null {
  if (!r || !HEX64.test(r.row_key ?? "")) return "bad row_key";
  if (typeof r.event_name !== "string" || !r.event_name || r.event_name.length > 50) return "bad event_name";
  if (!ACTION_SOURCES.includes(r.action_source)) return "bad action_source";
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isInteger(r.event_time) || r.event_time > now + 300 || r.event_time < now - MAX_EVENT_AGE_DAYS * 86400) return "event_time outside the allowed window";
  if (r.value != null && (typeof r.value !== "number" || !isFinite(r.value) || r.value < 0)) return "bad value";
  if (r.currency != null && !/^[A-Z]{3}$/.test(r.currency)) return "bad currency";
  if (r.num_items != null && !(Number.isInteger(r.num_items) && r.num_items >= 1 && r.num_items <= 1000)) return "bad num_items";
  if (r.sale_keys != null && !(Array.isArray(r.sale_keys) && r.sale_keys.length <= 300 && r.sale_keys.every((k: unknown) => typeof k === "string" && HEX64.test(k)))) return "bad sale_keys";
  const ud = r.user_data;
  if (!ud || typeof ud !== "object") return "missing user_data";
  let ids = 0;
  for (const [k, v] of Object.entries(ud)) {
    if (!Array.isArray(v) || v.length === 0 || v.length > 5 || !v.every((h) => typeof h === "string" && HEX64.test(h))) {
      return `user_data.${k} must be SHA-256 hashes`; // raw personal data is refused, never stored
    }
    if (k === "ph" || k === "em") ids++;
  }
  if (ids === 0) return "needs a hashed phone or email";
  return null;
}

export type SendResult = { sent: number; failed: number; uncertain: number; skipped: number; error?: string };

/** Claim and send one chunk (<= 200 rows). Safe to call again with the same rows: known rows are skipped, only failed ones are re-queued. */
export async function sendEventRows(env: Env, token: string, batch: Batch, rows: InRow[]): Promise<SendResult> {
  const seen = new Set<string>();
  const input = rows.filter((r) => (seen.has(r.row_key) ? false : (seen.add(r.row_key), true)));

  // 1. claim: insert new rows; re-queue only FAILED ones (changes = 1 means ours).
  const claimStmts = input.map((r) =>
    env.DB.prepare(
      `INSERT INTO offline_events (batch_id, client_id, dataset_id, is_test, row_key, event_name, event_time, action_source, value, currency, order_id, user_data_json, sale_keys_json, status)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?, 'pending')
       ON CONFLICT(dataset_id, is_test, row_key) DO UPDATE SET
         status='pending', batch_id=excluded.batch_id, error=NULL, updated_at=datetime('now')
       WHERE offline_events.status='failed'`
    ).bind(batch.id, batch.client_id, batch.dataset_id, batch.is_test, r.row_key, r.event_name, r.event_time, r.action_source, r.value ?? null, r.currency ?? null, r.order_id ?? null, JSON.stringify(r.user_data), r.sale_keys ? JSON.stringify(r.sale_keys) : null)
  );
  const claimed = await env.DB.batch(claimStmts);
  const mine = input.filter((_, i) => (claimed[i].meta.changes ?? 0) > 0);
  const skipped = input.length - mine.length;
  if (mine.length === 0) return { sent: 0, failed: 0, uncertain: 0, skipped };

  // 2. mark in-flight BEFORE the request, so a crash leaves them 'sending' (uncertain), never 'pending'.
  await env.DB.batch(
    mine.map((r) =>
      env.DB.prepare("UPDATE offline_events SET status='sending', updated_at=datetime('now') WHERE dataset_id=? AND is_test=? AND row_key=? AND status='pending'")
        .bind(batch.dataset_id, batch.is_test, r.row_key)
    )
  );

  const events: CapiEvent[] = mine.map((r) => ({
    event_name: r.event_name,
    event_time: r.event_time,
    action_source: r.action_source,
    event_id: r.row_key, // lets Meta de-duplicate too
    user_data: r.user_data,
    custom_data: { ...(r.currency ? { currency: r.currency } : {}), ...(r.value != null ? { value: r.value } : {}), ...(r.order_id ? { order_id: r.order_id } : {}), ...(r.num_items ? { num_items: r.num_items } : {}) },
  }));
  const result = await sendCapiEvents(env, token, batch.dataset_id, events, batch.test_event_code);

  // 3. record the outcome.
  const mark = (sql: string, ...extra: unknown[]) =>
    env.DB.batch(mine.map((r) => env.DB.prepare(sql).bind(...extra, batch.dataset_id, batch.is_test, r.row_key)));
  if (result.kind === "ok" && result.received === mine.length) {
    await mark("UPDATE offline_events SET status='sent', sent_at=datetime('now'), updated_at=datetime('now'), fbtrace_id=? WHERE dataset_id=? AND is_test=? AND row_key=?", result.fbtrace_id ?? null);
    if (!batch.is_test) await markSalesSent(env, batch.client_id, mine.map((r) => ({ key: r.row_key, sale_keys: r.sale_keys ?? [] })));
    return { sent: mine.length, failed: 0, uncertain: 0, skipped };
  }
  if (result.kind === "rejected") {
    await mark("UPDATE offline_events SET status='failed', error=?, updated_at=datetime('now'), fbtrace_id=? WHERE dataset_id=? AND is_test=? AND row_key=?", result.error.slice(0, 500), result.fbtrace_id ?? null);
    return { sent: 0, failed: mine.length, uncertain: 0, skipped, error: result.error };
  }
  // unknown outcome, or Meta accepted fewer than we sent: keep 'sending' and say so.
  const why = result.kind === "ok" ? `Meta accepted ${result.received} of ${mine.length}` : result.error;
  await mark("UPDATE offline_events SET error=?, updated_at=datetime('now') WHERE dataset_id=? AND is_test=? AND row_key=?", `Uncertain: ${why}`.slice(0, 500));
  return { sent: 0, failed: 0, uncertain: mine.length, skipped, error: why };
}

export async function markSalesSent(env: Env, clientId: number, events: Array<{ key: string; sale_keys: string[] }>) {
  const stmts: D1PreparedStatement[] = [];
  for (const ev of events) {
    for (let i = 0; i < ev.sale_keys.length; i += 90) {
      const part = ev.sale_keys.slice(i, i + 90);
      stmts.push(
        env.DB.prepare(
          `UPDATE sales SET meta_state='sent', meta_event_key=?, updated_at=datetime('now') WHERE client_id=? AND sale_key IN (${part.map(() => "?").join(",")})`
        ).bind(ev.key, clientId, ...part)
      );
    }
  }
  for (let i = 0; i < stmts.length; i += 80) await env.DB.batch(stmts.slice(i, i + 80));
}
