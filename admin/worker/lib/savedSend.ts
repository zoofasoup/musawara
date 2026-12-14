// Sending the sales that are already saved to Meta, without uploading the file again.
// Everything is rebuilt from the database on every call (nothing comes from the browser but the range and the mode), with the same
// planning (`planMeta`) and event shape (`unitEvent`) as an upload, so the ledger treats both alike: one event per booking, never twice.

import { planMeta, unitEvent, type MetaUnit, type SaleRow } from "../../src/lib/conversions.ts";
import { contactBox, openContact } from "./contact";
import { sendEventRows, validateRow, type InRow, type SendResult } from "./capiSend";
import type { Env } from "../types";

export type Dest = { dataset_id: string; event_name: string; action_source: string; currency: string; sent_elsewhere_until: string | null; no_other_sender: number };
export type Range = { from: string; to: string };

/** Why a sale is not in the "ready" group. Every saved sale in the range lands in exactly one. */
export type Counts = { ready: number; waiting: number; edited: number; no_contact: number; too_old: number; before_cutoff: number; sent: number; earlier: number };
export type Preview = {
  counts: Counts;
  bookings: number;
  people: number;
  value: number;
  /** The first bookings, newest first. Labels are the short ones already shown on the Sales page. */
  list: Array<{ label: string; people: number; date: string; value: number }>;
};

const NOON_WIB_UTC_HOURS = 5; // a sale dated D happened at 12:00 WIB, which is 05:00 UTC
const noonOf = (date: string) => Math.floor(Date.parse(`${date}T0${NOON_WIB_UTC_HOURS}:00:00Z`) / 1000);

export async function loadDest(env: Env, clientId: number): Promise<Dest | null> {
  const d = await env.DB.prepare("SELECT dataset_id, event_name, action_source, currency, sent_elsewhere_until, no_other_sender FROM capi_settings WHERE client_id=?").bind(clientId).first<Dest>();
  return d && d.dataset_id ? d : null;
}

type Row = { sale_key: string; sale_date: string; value: number; label: string | null; group_key: string | null; has_contact: number; meta_state: string; contact_enc: string | null; edited_at: string | null };

/** What would be sent now, and why the rest is not. `isTest` only changes which earlier sends count as "already done". */
export async function planSaved(env: Env, clientId: number, range: Range, dest: Dest, isTest: boolean, nowSec = Math.floor(Date.now() / 1000)): Promise<{ units: MetaUnit[]; preview: Preview }> {
  const { results } = await env.DB.prepare(
    `SELECT sale_key, sale_date, value, label, group_key, has_contact, meta_state, contact_enc, edited_at FROM sales
      WHERE client_id=? AND deleted_at IS NULL AND COALESCE(pay_status, '') <> 'cancelled' AND sale_date BETWEEN ? AND ?
      ORDER BY sale_date, id`
  ).bind(clientId, range.from, range.to).all<Row>();

  const counts: Counts = { ready: 0, waiting: 0, edited: 0, no_contact: 0, too_old: 0, before_cutoff: 0, sent: 0, earlier: 0 };
  const box = await contactBox(env.JWT_SECRET); // one key for the whole call
  const cutoff = dest.sent_elsewhere_until;
  const rows: SaleRow[] = [];
  const hasHash = new Set<string>();
  for (const r of results) {
    if (cutoff && r.sale_date <= cutoff) { counts.before_cutoff++; continue; }
    const hashes = (await openContact(box, r.contact_enc)) ?? {};
    if (Object.keys(hashes).length) hasHash.add(r.sale_key);
    rows.push({
      sheet: "saved", line: 0, status: "saved", sale_key: r.sale_key, label: r.label ?? "", date: r.sale_date,
      // never later than a minute ago: a sale dated today and sent before noon WIB must not look like the future to Meta
      time: Math.min(noonOf(r.sale_date), nowSec - 60),
      value: r.value, source: "", consultant: "", group_key: r.group_key, has_contact: Boolean(r.has_contact), hashes,
      departure: null, package: "", room: "", dp: null, pay_status: null,
    });
  }
  const state = Object.fromEntries(results.map((r) => [r.sale_key, r.meta_state]));
  const units = planMeta(rows, state, nowSec);
  const byKey = new Map(results.map((r) => [r.sale_key, r]));

  // Earlier sends in the ledger (a test already sent, or a live send whose sales were not marked) are not sent again.
  const events = await Promise.all(units.map((u) => unitEvent(u, { datasetId: dest.dataset_id, eventName: dest.event_name, actionSource: dest.action_source, currency: dest.currency })));
  const known = new Set<string>();
  for (let i = 0; i < events.length; i += 90) {
    const part = events.slice(i, i + 90).map((e) => e.row_key);
    const res = await env.DB.prepare(`SELECT row_key FROM offline_events WHERE dataset_id=? AND is_test=? AND status IN ('sent','sending') AND row_key IN (${part.map(() => "?").join(",")})`)
      .bind(dest.dataset_id, isTest ? 1 : 0, ...part).all<{ row_key: string }>();
    res.results.forEach((r) => known.add(r.row_key));
  }
  const ready: MetaUnit[] = [];
  units.forEach((u, i) => (known.has(events[i].row_key) ? u.rows.forEach(() => counts.earlier++) : ready.push(u)));

  const inReady = new Set(ready.flatMap((u) => u.sale_keys));
  for (const r of rows) {
    const key = r.sale_key!;
    if (inReady.has(key)) { counts.ready++; continue; }
    if (r.meta === "send") continue; // counted as earlier above
    if (r.meta === "sent") counts.sent++;
    else if (r.meta === "too_old") counts.too_old++;
    else if (r.has_contact && !hasHash.has(key)) (byKey.get(key)!.edited_at ? counts.edited++ : counts.waiting++); // has a phone in the sheet, hashes arrive with the next sync
    else counts.no_contact++;
  }

  const list = [...ready].sort((a, b) => b.event_time - a.event_time).slice(0, 100).map((u) => ({
    label: u.rows.map((m) => m.label).filter(Boolean).slice(0, 2).join(", ") || "–",
    people: u.count,
    date: u.rows.map((m) => m.date).sort().at(-1) ?? "",
    value: u.value,
  }));
  return { units: ready, preview: { counts, bookings: ready.length, people: ready.reduce((n, u) => n + u.count, 0), value: ready.reduce((n, u) => n + u.value, 0), list } };
}

export const MAX_PER_CALL = 400;

/** Plan again, then send up to MAX_PER_CALL bookings. The caller repeats while `remaining` shrinks. */
export async function sendSaved(
  env: Env, token: string, clientId: number, userId: number, range: Range, dest: Dest, test: { on: boolean; code: string | null }, batchId?: number
): Promise<SendResult & { batch_id: number | null; remaining: number }> {
  const { units } = await planSaved(env, clientId, range, dest, test.on);
  if (units.length === 0) return { sent: 0, failed: 0, uncertain: 0, skipped: 0, batch_id: batchId ?? null, remaining: 0 };
  let id = batchId ?? null;
  if (id == null) {
    const row = await env.DB.prepare("INSERT INTO offline_batches (client_id, dataset_id, filename, is_test, test_event_code, created_by) VALUES (?,?,?,?,?,?) RETURNING id")
      .bind(clientId, dest.dataset_id, "Saved sales", test.on ? 1 : 0, test.on ? test.code : null, userId).first<{ id: number }>();
    id = row!.id;
  }
  const batch = { id, client_id: clientId, dataset_id: dest.dataset_id, is_test: test.on ? 1 : 0, test_event_code: test.on ? test.code : null };
  const take = units.slice(0, MAX_PER_CALL);
  const events = (await Promise.all(take.map((u) => unitEvent(u, { datasetId: dest.dataset_id, eventName: dest.event_name, actionSource: dest.action_source, currency: dest.currency })))) as InRow[];
  const valid = events.filter((e) => validateRow(e) === null); // a row Meta would refuse must not stop the others
  const total: SendResult = { sent: 0, failed: 0, uncertain: 0, skipped: events.length - valid.length };
  for (let i = 0; i < valid.length; i += 200) {
    const r = await sendEventRows(env, token, batch, valid.slice(i, i + 200));
    total.sent += r.sent; total.failed += r.failed; total.uncertain += r.uncertain; total.skipped += r.skipped;
    if (r.error) total.error = r.error;
    if (r.failed || r.uncertain) break; // do not hammer Meta after a refusal
  }
  return { ...total, batch_id: id, remaining: units.length - take.length };
}

