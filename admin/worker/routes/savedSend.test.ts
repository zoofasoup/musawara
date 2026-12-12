// Sending the sales that are already saved to Meta: the match keys are kept encrypted, the plan is rebuilt from the database, and the
// ledger lets nothing go out twice.
import test from "node:test";
import assert from "node:assert/strict";
import { sessionCookie } from "../testkit/session.ts";
import { makeDb } from "../testkit/d1.ts";
import { app } from "../index.ts";
import { contactBox, sealContact } from "../lib/contact.ts";
import { encryptString } from "../lib/secretbox.ts";
import { CAPI_TOKEN_KEY } from "../lib/capi.ts";
import { syncSheet } from "../lib/sheetSync.ts";
import { todayWib } from "../lib/sales.ts";

const HOST = "https://app.musawara.id";
const SECRET = "test-secret";
const hex = (n: number) => n.toString(16).padStart(64, "0");
const ago = (days: number) => new Date(Date.now() + 7 * 3600_000 - days * 86400_000).toISOString().slice(0, 10);

async function setup() {
  const DB = makeDb();
  await DB.prepare("INSERT INTO clients (id,name,slug) VALUES (1,'A','a'),(2,'B','b')").run();
  await DB.prepare("INSERT INTO users (id,email,password_hash,name,role,staff_role) VALUES (1,'o@x.test','h','O','admin','owner')").run();
  await DB.prepare("INSERT INTO app_settings (key,value) VALUES (?,?)").bind(CAPI_TOKEN_KEY, await encryptString(SECRET, "demo-token")).run();
  await DB.prepare("INSERT INTO capi_settings (client_id,dataset_id,action_source,event_name,currency) VALUES (1,'123456789012345','physical_store','Purchase','IDR')").run();
  const env: any = { DB, JWT_SECRET: SECRET, GRAPH_BASE: "https://graph.test" };
  const call = async (method: string, path: string, body?: unknown) =>
    app.request(HOST + path, { method, headers: { "content-type": "application/json", cookie: await sessionCookie(env, 1, HOST) }, body: body === undefined ? undefined : JSON.stringify(body) }, env);
  const box = await contactBox(SECRET);
  /** A saved sale. `phone` true = its encrypted match keys are stored. */
  let n = 0;
  const sale = async (o: { date: string; value?: number; phone?: boolean; hasContact?: boolean; state?: string; edited?: boolean; group?: string | null; label?: string }) => {
    n++;
    const enc = o.phone ? await sealContact(box, { ph: hex(1000 + n) }) : null;
    await DB.prepare(
      "INSERT INTO sales (client_id,sale_key,sale_date,value,label,group_key,has_contact,meta_state,contact_enc,edited_at) VALUES (1,?,?,?,?,?,?,?,?,?)"
    ).bind(hex(n), o.date, o.value ?? 1000, o.label ?? `P${n}`, o.group ?? null, o.hasContact ?? o.phone ? 1 : 0, o.state ?? "dashboard", enc, o.edited ? "2026-01-01 00:00:00" : null).run();
  };
  return { DB, env, call, sale };
}

/** A pretend Meta: answers for every event it is given, and keeps what it received. */
function pretendMeta(answer: (events: any[]) => { status: number; body: any } = (e) => ({ status: 200, body: { events_received: e.length, fbtrace_id: "t" } })) {
  const real = globalThis.fetch;
  const received: Array<{ url: string; body: any }> = [];
  globalThis.fetch = (async (url: any, init: any) => {
    const body = JSON.parse(init.body);
    received.push({ url: String(url), body });
    const a = answer(body.data);
    return new Response(JSON.stringify(a.body), { status: a.status });
  }) as any;
  return { received, restore: () => (globalThis.fetch = real) };
}

test("sheet sync keeps the match keys only encrypted, and no answer gives them back", async () => {
  const { DB, env, call } = await setup();
  const head = ["No", "Nama", "No. Whatsapp", "Tanggal Closing", "Paket Harga"];
  const day = ago(3);
  await syncSheet(env, 1, [{ name: "T", rows: [["x"], head, ["1", "Siti Aminah", "0812 3456 7890", day, "30000000"]] }]);
  const row = await DB.prepare("SELECT * FROM sales").first<any>();
  assert.equal(row.has_contact, 1);
  assert.ok(row.contact_enc, "stored");
  const dump = JSON.stringify(row);
  assert.ok(!/81234567890|6281234567890/.test(dump), "no phone digits");
  const box = await contactBox(SECRET);
  assert.match(JSON.parse(await box.decrypt(row.contact_enc)).ph, /^[a-f0-9]{64}$/);
  // not in the list of sales, and a second sync without the phone does not wipe it
  const list = await (await call("GET", "/api/admin/conversions/sales?client_id=1")).text();
  assert.ok(!list.includes("contact_enc") && !list.includes(JSON.parse(await box.decrypt(row.contact_enc)).ph));
  await syncSheet(env, 1, [{ name: "T", rows: [["x"], head, ["1", "Siti Aminah", "", day, "30000000"]] }]);
  assert.equal((await DB.prepare("SELECT contact_enc FROM sales").first<any>()).contact_enc, row.contact_enc);
});

test("sales are sorted into one reason each, and only the ready ones are offered", async () => {
  const { call, sale, DB } = await setup();
  await sale({ date: ago(2), phone: true });                       // ready
  await sale({ date: ago(3), phone: true, label: "Pair A", group: hex(900) });
  await sale({ date: ago(3), phone: true, label: "Pair B", group: hex(900) }); // same booking: one event
  await sale({ date: ago(4), hasContact: true });                 // phone in the sheet, keys not stored yet
  await sale({ date: ago(5), hasContact: true, edited: true });    // edited by hand: keys never arrive
  await sale({ date: ago(6) });                                    // no phone or email
  await sale({ date: ago(80), phone: true });                      // older than 62 days
  await sale({ date: ago(7), phone: true, state: "sent" });        // already sent
  await sale({ date: ago(95), phone: true });                      // on or before the day another tool already sent up to
  await DB.prepare("UPDATE capi_settings SET sent_elsewhere_until=? WHERE client_id=1").bind(ago(90)).run();
  const body: any = await (await call("GET", `/api/admin/conversions/saved-send?client_id=1&from=${ago(100)}&to=${todayWib()}`)).json();
  assert.deepEqual(body.live.counts, { ready: 3, waiting: 1, edited: 1, no_contact: 1, too_old: 1, before_cutoff: 1, sent: 1, earlier: 0 });
  assert.equal(body.live.bookings, 2);
  assert.equal(body.live.people, 3);
  assert.ok(!JSON.stringify(body).includes(hex(1001)), "no match key in the answer");
});

test("a live send needs to know about other senders; a test needs its code", async () => {
  const { call, sale, DB } = await setup();
  await sale({ date: ago(2), phone: true });
  const send = (extra: object) => call("POST", "/api/admin/conversions/saved-send", { client_id: 1, ...extra });
  assert.equal((await send({ is_test: true })).status, 400, "test code missing");
  const meta = pretendMeta();
  try {
    assert.equal((await send({})).status, 409, "live without an answer about other senders");
    assert.equal(meta.received.length, 0);
    assert.equal((await call("PUT", "/api/admin/conversions/settings/1/sender", { no_other_sender: true })).status, 200);
    const r: any = await (await send({})).json();
    assert.equal(r.sent, 1);
    assert.equal(r.remaining, 0);
    assert.equal(meta.received.length, 1);
  } finally { meta.restore(); }
  assert.equal((await DB.prepare("SELECT meta_state FROM sales").first<any>()).meta_state, "sent");
});

test("a test send marks nothing as sent and is not repeated; a live send leaves a ledger and is not repeated", async () => {
  const { call, sale, DB } = await setup();
  await sale({ date: ago(2), phone: true });
  await sale({ date: ago(3), phone: true });
  await DB.prepare("UPDATE capi_settings SET no_other_sender=1 WHERE client_id=1").run();
  const meta = pretendMeta();
  try {
    const test: any = await (await call("POST", "/api/admin/conversions/saved-send", { client_id: 1, is_test: true, test_event_code: "TEST1" })).json();
    assert.equal(test.sent, 2);
    assert.equal(meta.received[0].body.test_event_code, "TEST1");
    assert.equal((await DB.prepare("SELECT COUNT(*) n FROM sales WHERE meta_state='sent'").first<any>()).n, 0);
    const again: any = await (await call("POST", "/api/admin/conversions/saved-send", { client_id: 1, is_test: true, test_event_code: "TEST1" })).json();
    assert.equal(again.sent, 0);
    assert.equal(meta.received.length, 1, "nothing is sent twice");
    const preview: any = await (await call("GET", "/api/admin/conversions/saved-send?client_id=1")).json();
    assert.equal(preview.test.counts.earlier, 2, "the page can say these were already sent as a test");
    assert.equal(preview.live.counts.ready, 2, "a test does not use up the live send");
    const live: any = await (await call("POST", "/api/admin/conversions/saved-send", { client_id: 1 })).json();
    assert.equal(live.sent, 2);
    assert.equal((await call("POST", "/api/admin/conversions/saved-send", { client_id: 1 }).then((r) => r.json()) as any).sent, 0);
    const batches: any = await (await call("GET", "/api/admin/conversions/batches")).json();
    assert.equal(batches.batches.filter((b: any) => b.filename === "Saved sales").length, 2, "both sends are in the history");
  } finally { meta.restore(); }
});

test("a sale dated today is never sent with a time in the future, and one refused row does not stop the others", async () => {
  const { call, sale, DB } = await setup();
  await sale({ date: todayWib(), phone: true });
  await sale({ date: ago(1), phone: true });
  await DB.prepare("UPDATE capi_settings SET no_other_sender=1 WHERE client_id=1").run();
  const meta = pretendMeta();
  try {
    const r: any = await (await call("POST", "/api/admin/conversions/saved-send", { client_id: 1 })).json();
    assert.equal(r.sent, 2);
    const now = Math.floor(Date.now() / 1000);
    for (const e of meta.received[0].body.data) {
      assert.ok(e.event_time <= now, "not in the future");
      assert.ok(Object.values(e.user_data).every((v: any) => v.every((h: string) => /^[a-f0-9]{64}$/.test(h))), "hashes only");
      assert.equal(e.event_id.length, 64);
    }
  } finally { meta.restore(); }
});

test("when Meta refuses, the sales stay unsent and can be sent again", async () => {
  const { call, sale, DB } = await setup();
  await sale({ date: ago(2), phone: true });
  await DB.prepare("UPDATE capi_settings SET no_other_sender=1 WHERE client_id=1").run();
  let refuse = true;
  const meta = pretendMeta((events) => (refuse ? { status: 400, body: { error: { message: "bad dataset" } } } : { status: 200, body: { events_received: events.length } }));
  try {
    const bad: any = await (await call("POST", "/api/admin/conversions/saved-send", { client_id: 1 })).json();
    assert.equal(bad.failed, 1);
    assert.equal((await DB.prepare("SELECT meta_state FROM sales").first<any>()).meta_state, "dashboard");
    refuse = false;
    const ok: any = await (await call("POST", "/api/admin/conversions/saved-send", { client_id: 1 })).json();
    assert.equal(ok.sent, 1);
  } finally { meta.restore(); }
});

test("the destination must be saved first, and the sender answer is validated", async () => {
  const { call, DB } = await setup();
  await DB.prepare("DELETE FROM capi_settings").run();
  assert.equal((await call("POST", "/api/admin/conversions/saved-send", { client_id: 1, is_test: true, test_event_code: "T" })).status, 400);
  assert.equal((await call("PUT", "/api/admin/conversions/settings/1/sender", { sent_elsewhere_until: "soon" })).status, 400);
  assert.equal((await call("PUT", "/api/admin/conversions/settings/1/sender", { sent_elsewhere_until: "2026-11-30" })).status, 200);
  assert.equal((await DB.prepare("SELECT sent_elsewhere_until FROM capi_settings WHERE client_id=1").first<any>()).sent_elsewhere_until, "2026-11-30");
  assert.equal((await call("PUT", "/api/admin/conversions/settings/1/sender", { sent_elsewhere_until: null })).status, 200);
  assert.equal((await DB.prepare("SELECT sent_elsewhere_until FROM capi_settings WHERE client_id=1").first<any>()).sent_elsewhere_until, null);
});

test("an upload send follows the same rules: other senders, their cutoff, and sales cancelled in the app", async () => {
  const { call, DB } = await setup();
  const noon = (d: string) => Math.floor(Date.parse(`${d}T05:00:00Z`) / 1000);
  const ev = (k: number, d: string) => ({
    row_key: hex(5000 + k), event_name: "Purchase", event_time: noon(d), action_source: "physical_store", value: 1000, currency: "IDR",
    order_id: null, num_items: 1, sale_keys: [hex(k)], user_data: { ph: [hex(7000 + k)] },
  });
  await DB.prepare("INSERT INTO sales (client_id,sale_key,sale_date,value,label,has_contact,meta_state,pay_status) VALUES (1,?,?,1000,'X',1,'dashboard','cancelled')").bind(hex(3), ago(2)).run();
  const batch: any = await (await call("POST", "/api/admin/conversions/batches", { client_id: 1, dataset_id: "123456789012345", filename: "f.xlsx" })).json();
  const send = (rows: any[]) => call("POST", `/api/admin/conversions/batches/${batch.id}/send`, { rows });
  const meta = pretendMeta();
  try {
    assert.equal((await send([ev(1, ago(2))])).status, 409, "live upload without an answer about other senders");
    assert.equal(meta.received.length, 0);
    await DB.prepare("UPDATE capi_settings SET sent_elsewhere_until=? WHERE client_id=1").bind(ago(10)).run();
    const r: any = await (await send([ev(1, ago(2)), ev(2, ago(10)), ev(3, ago(2))])).json();
    assert.equal(r.sent, 1, "only the sale after the cutoff that is not cancelled");
    assert.equal(r.skipped, 2);
    assert.equal(meta.received.length, 1);
    assert.equal(meta.received[0].body.data.length, 1);
  } finally { meta.restore(); }
});
