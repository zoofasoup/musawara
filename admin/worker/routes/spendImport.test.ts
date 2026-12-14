// Importing a marketplace ad report: re-importing a day replaces what the earlier import wrote, hand-typed entries stay.
import test from "node:test";
import assert from "node:assert/strict";
import { sessionCookie } from "../testkit/session.ts";
import { makeDb } from "../testkit/d1.ts";
import { app } from "../index.ts";

const HOST = "https://app.musawara.id";

async function setup() {
  const DB = makeDb();
  await DB.prepare("INSERT INTO clients (id,name,slug) VALUES (1,'A','a'),(2,'B','b')").run();
  await DB.prepare("INSERT INTO users (id,email,password_hash,name,role,staff_role) VALUES (1,'o@x.test','h','O','admin','owner'),(2,'ads@x.test','h','Ads','admin','ads')").run();
  await DB.prepare("INSERT INTO user_clients (user_id, client_id) VALUES (2,1)").run();
  await DB.prepare("INSERT INTO spend_entries (client_id,source,category,date,amount,note) VALUES (1,'tiktok','ads','2026-09-01',7,'typed by hand')").run();
  const env: any = { DB, JWT_SECRET: "test-secret" };
  const post = async (userId: number, body: unknown) =>
    app.request(HOST + "/api/admin/spend/import", { method: "POST", headers: { "content-type": "application/json", cookie: await sessionCookie(env, userId, HOST) }, body: JSON.stringify(body) }, env);
  const rows = async () => (await DB.prepare("SELECT date, amount FROM spend_entries WHERE client_id=1 AND source='tiktok' ORDER BY date, amount").all<{ date: string; amount: number }>()).results.map((r) => `${r.date}:${r.amount}`);
  return { post, rows, DB };
}

test("a second import replaces the first and keeps hand-typed entries", async () => {
  const { post, rows } = await setup();
  const first = await post(1, { source: "tiktok", client_id: 1, overlap: "keep", rows: [{ date: "2026-09-01", amount: 100 }, { date: "2026-09-02", amount: 50 }] });
  assert.equal(first.status, 200);
  assert.deepEqual(await first.json(), { days: 2, total: 150, replaced: 0 });
  await post(1, { source: "tiktok", client_id: 1, overlap: "keep", rows: [{ date: "2026-09-01", amount: 120 }, { date: "2026-09-02", amount: 0 }] });
  assert.deepEqual(await rows(), ["2026-09-01:7", "2026-09-01:120"]);
});

for (const source of ["shopee", "tiktok", "tokopedia", "other"]) {
  test(`${source}: a month total over hand-typed days is not saved until the person chooses`, async () => {
    const { post, DB } = await setup();
    await DB.prepare("INSERT INTO spend_entries (client_id,source,category,date,amount) VALUES (1,?,'ads','2026-12-01',100),(1,?,'ads','2026-12-03',200),(1,?,'fee','2026-12-03',9)").bind(source, source, source).run();
    const body = { source, client_id: 1, from: "2026-12-01", to: "2026-12-11", rows: [{ date: "2026-12-11", amount: 1100 }] };
    const sum = async () => (await DB.prepare("SELECT SUM(amount) n FROM spend_entries WHERE client_id=1 AND source=? AND category='ads' AND date >= '2026-12-01'").bind(source).first<any>()).n;

    const asked = await post(1, body);
    assert.equal(asked.status, 409);
    const answer: any = await asked.json();
    assert.equal(answer.code, "overlap");
    assert.deepEqual(answer.typed, { days: 2, total: 300 });
    assert.equal(await sum(), 300, "nothing saved yet");

    const replaced = await post(1, { ...body, overlap: "replace" });
    assert.deepEqual(await replaced.json(), { days: 11, total: 1100, replaced: 2 });
    assert.equal(await sum(), 1100, "counted once");
    assert.equal((await DB.prepare("SELECT COUNT(*) n FROM spend_entries WHERE category='fee'").first<any>()).n, 1, "fees stay");
    assert.equal((await post(1, body)).status, 200, "the same report again needs no choice");
    assert.equal(await sum(), 1100);
  });
}

test("company-wide days saved before clients became required are pointed out and never deleted", async () => {
  const { post, DB } = await setup();
  const rows = [{ date: "2026-09-05", amount: 80 }];
  await DB.prepare("INSERT INTO spend_entries (client_id,source,category,date,amount,note) VALUES (NULL,'shopee','ads','2026-09-05',80,'Imported from ad report')").run();
  const asClient = await post(1, { source: "shopee", client_id: 1, rows });
  assert.equal(asClient.status, 409);
  assert.deepEqual(((await asClient.json()) as any).other, { days: 1, total: 80 });
  assert.equal((await post(1, { source: "shopee", client_id: 1, rows, overlap: "replace" })).status, 200);
  assert.equal((await DB.prepare("SELECT COUNT(*) n FROM spend_entries WHERE source='shopee'").first<any>()).n, 2);
  assert.equal((await post(1, { source: "shopee", client_id: null, rows })).status, 400, "no new company-wide cost");
  assert.equal((await post(2, { source: "shopee", client_id: 1, rows })).status, 200, "someone limited to a client is not told about company-wide cost");
});

test("bad input and other people's clients are refused", async () => {
  const { post, rows } = await setup();
  for (const body of [
    { source: "meta", client_id: 1, rows: [{ date: "2026-09-01", amount: 1 }] },
    { source: "tiktok", client_id: 1, rows: [] },
    { source: "tiktok", client_id: 1, rows: [{ date: "01/09/2026", amount: 1 }] },
    { source: "tiktok", client_id: 1, rows: [{ date: "2026-09-01", amount: -1 }] },
    { source: "tiktok", client_id: 1, rows: [{ date: "2026-09-01", amount: 1 }, { date: "2026-09-01", amount: 2 }] },
    { source: "tiktok", client_id: 99, rows: [{ date: "2026-09-01", amount: 1 }] },
  ]) assert.equal((await post(1, body)).status, 400, JSON.stringify(body));
  assert.equal((await post(2, { source: "tiktok", client_id: 2, rows: [{ date: "2026-09-01", amount: 1 }] })).status, 403);
  assert.equal((await post(2, { source: "tiktok", client_id: null, rows: [{ date: "2026-09-01", amount: 1 }] })).status, 400);
  assert.deepEqual(await rows(), ["2026-09-01:7"]);
});

test("a period's total is spread per day, replaces what was imported inside it, and keeps the platform's own results", async () => {
  const { post, DB } = await setup();
  const month = (to: string, amount: number) => ({ source: "tiktok", client_id: 1, from: "2026-11-01", to, rows: [{ date: to, amount, revenue: amount * 2, orders: 3 }] });
  assert.equal((await post(1, month("2026-11-27", 500))).status, 200);
  assert.equal((await post(1, month("2026-11-30", 700))).status, 200);
  const one = async (sql: string) => ({ ...(await DB.prepare(sql).first<any>()) });
  assert.deepEqual(
    await one("SELECT COUNT(*) n, SUM(amount) amount, MIN(date) a, MAX(date) b, SUM(amount <> CAST(amount AS INTEGER)) broken FROM spend_entries WHERE client_id=1 AND date >= '2026-11-01' AND note LIKE '%spread per day%'"),
    { n: 30, amount: 700, a: "2026-11-01", b: "2026-11-30", broken: 0 },
  );
  assert.deepEqual(await one("SELECT SUM(revenue) revenue, SUM(orders) orders FROM ad_results"), { revenue: 1400, orders: 3 });
  assert.equal((await one("SELECT COUNT(*) n FROM spend_entries WHERE date='2026-09-01'")).n, 1, "other entries stay");
  assert.equal((await post(1, { ...month("2026-11-30", 1), from: "2026-12-01" })).status, 400, "rows must lie inside the period");
  assert.equal((await post(1, { source: "tiktok", client_id: 1, rows: [{ date: "2026-11-01", amount: 1, revenue: -2 }] })).status, 400);
});

test("typed spend needs a client: no new company-wide cost", async () => {
  const { DB } = await setup();
  const env: any = { DB, JWT_SECRET: "test-secret" };
  const add = async (client_id: unknown) =>
    app.request(HOST + "/api/admin/spend/entries", { method: "POST", headers: { "content-type": "application/json", cookie: await sessionCookie(env, 1, HOST) }, body: JSON.stringify({ source: "shopee", category: "ads", date: "2026-09-03", amount: 5, client_id }) }, env);
  assert.equal((await add(null)).status, 400);
  assert.equal((await add("")).status, 400);
  assert.equal((await add(1)).status, 200);
  assert.equal((await DB.prepare("SELECT COUNT(*) n FROM spend_entries WHERE client_id IS NULL").first<any>()).n, 0);
});
