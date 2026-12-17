import test from "node:test";
import assert from "node:assert/strict";
import { sessionCookie } from "../testkit/session.ts";
import { makeDb } from "../testkit/d1.ts";
import { app } from "../index.ts";

const HOST = "https://app.musawara.id";

async function setup() {
  const DB = makeDb();
  await DB.prepare("INSERT INTO clients (id,name,slug) VALUES (1,'A','a'),(2,'B','b')").run();
  await DB.prepare(
    `INSERT INTO users (id,email,password_hash,name,role,staff_role) VALUES
     (1,'o@x.test','h','O','admin','owner'), (2,'ads@x.test','h','Ads','admin','ads'), (3,'c@x.test','h','C','admin','content')`
  ).run();
  await DB.prepare("INSERT INTO user_clients (user_id, client_id) VALUES (2,1)").run();
  const env: any = { DB, JWT_SECRET: "test-secret" };
  const call = async (id: number | null, method: string, path: string, body?: unknown) =>
    app.request(HOST + path, { method, headers: { "content-type": "application/json", ...(id ? { cookie: await sessionCookie(env, id, HOST) } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }, env);
  return { DB, call };
}
const good = (client_id = 1) => ({
  client_id, name: "Info DM", channel: "instagram", trigger_type: "comment_keyword",
  trigger: { keywords: ["info", "info"], match: "contains", media_ids: ["123"] },
  actions: { steps: [{ type: "send_dm", text: "Hai!" }, { type: "send_link", url: "https://x.test/a" }] },
});

test("create, list, read, update, delete", async () => {
  const { call } = await setup();
  const made: any = await (await call(1, "POST", "/api/admin/automations", good())).json();
  assert.equal(made.enabled, false);
  assert.deepEqual(made.trigger.keywords, ["info"]);
  assert.equal(made.daily_limit, 200);
  const list: any = await (await call(1, "GET", "/api/admin/automations?client_id=1")).json();
  assert.equal(list.automations.length, 1);
  assert.equal((await (await call(1, "GET", `/api/admin/automations/${made.id}`)).json() as any).name, "Info DM");
  const up: any = await (await call(1, "PUT", `/api/admin/automations/${made.id}`, { enabled: true, daily_limit: 10, trigger: { keywords: ["harga"], match: "exact" } })).json();
  assert.deepEqual([up.enabled, up.daily_limit, up.trigger.keywords, up.trigger.match], [true, 10, ["harga"], "exact"]);
  assert.equal(up.actions.steps.length, 2, "untouched parts stay");
  assert.equal((await call(1, "DELETE", `/api/admin/automations/${made.id}`)).status, 200);
  assert.equal((await call(1, "GET", `/api/admin/automations/${made.id}`)).status, 404);
});

test("bad input is refused with a reason", async () => {
  const { call } = await setup();
  const bad = async (o: any) => (await call(1, "POST", "/api/admin/automations", { ...good(), ...o })).status;
  assert.equal(await bad({ name: " " }), 400);
  assert.equal(await bad({ channel: "tiktok" }), 400);
  assert.equal(await bad({ channel: "facebook", trigger_type: "story_mention" }), 400);
  assert.equal(await bad({ trigger: { keywords: [] } }), 400);
  assert.equal(await bad({ actions: { steps: [] } }), 400);
  assert.equal(await bad({ actions: { steps: [{ type: "send_link", url: "javascript:x" }] } }), 400);
  assert.equal(await bad({ daily_limit: 0 }), 400);
  assert.equal(await bad({ client_id: 99 }), 404);
});

test("a non-owner reaches only assigned clients; Content and logged-out are refused", async () => {
  const { call } = await setup();
  assert.equal((await call(2, "POST", "/api/admin/automations", good(2))).status, 403);
  const mine: any = await (await call(2, "POST", "/api/admin/automations", good(1))).json();
  const theirs: any = await (await call(1, "POST", "/api/admin/automations", good(2))).json();
  assert.equal((await call(2, "GET", `/api/admin/automations/${theirs.id}`)).status, 403);
  assert.equal((await call(2, "PUT", `/api/admin/automations/${theirs.id}`, { enabled: true })).status, 403);
  assert.equal((await call(2, "DELETE", `/api/admin/automations/${theirs.id}`)).status, 403);
  assert.equal((await call(2, "GET", `/api/admin/automations/${theirs.id}/runs`)).status, 403);
  const list: any = await (await call(2, "GET", "/api/admin/automations")).json();
  assert.deepEqual(list.automations.map((a: any) => a.id), [mine.id]);
  assert.equal((await call(3, "GET", "/api/admin/automations")).status, 403);
  assert.equal((await call(null, "GET", "/api/admin/automations")).status, 401);
});

test("runs: newest first, paged, with 7-day counts; no message text is stored", async () => {
  const { call, DB } = await setup();
  const made: any = await (await call(1, "POST", "/api/admin/automations", good())).json();
  for (let i = 1; i <= 3; i++) await DB.prepare("INSERT INTO automation_runs (automation_id, external_event_id, sender_ref, status, reason) VALUES (?,?,?,?,?)").bind(made.id, `e${i}`, "U", i === 3 ? "skipped" : "sent", i === 3 ? "daily_limit" : null).run();
  const r: any = await (await call(1, "GET", `/api/admin/automations/${made.id}/runs?limit=2`)).json();
  assert.deepEqual(r.runs.map((x: any) => x.external_event_id), ["e3", "e2"]);
  assert.deepEqual(r.last_7_days, { sent: 2, skipped: 1 });
  const next: any = await (await call(1, "GET", `/api/admin/automations/${made.id}/runs?before=${r.runs[1].id}`)).json();
  assert.deepEqual(next.runs.map((x: any) => x.external_event_id), ["e1"]);
  const cols = (await DB.prepare("PRAGMA table_info(automation_runs)").all<any>()).results.map((c) => c.name);
  assert.ok(!cols.some((c) => /text|body|message|name/.test(c)));
});
