// My tasks (/api/admin/my-work): each role gets only the parts it can act on, mine by default, and never another client's rows.
import test from "node:test";
import assert from "node:assert/strict";
import { sessionCookie } from "../testkit/session.ts";
import { makeDb } from "../testkit/d1.ts";
import { app } from "../index.ts";
import { ymdInTz } from "../lib/dates.ts";

const HOST = "https://app.musawara.id";

async function setup() {
  const DB = makeDb();
  const t = ymdInTz("Asia/Jakarta");
  const day = (n: number) => new Date(Date.parse(`${t}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
  await DB.prepare("INSERT INTO clients (id,name,slug) VALUES (1,'A','a'),(2,'B','b')").run();
  await DB.prepare(
    `INSERT INTO users (id,email,password_hash,name,role,staff_role) VALUES
     (1,'o@x.test','h','Owner','admin','owner'),(2,'ads@x.test','h','Ads','admin','ads'),
     (3,'c@x.test','h','Content','admin','content'),(4,'crm@x.test','h','Crm','admin','crm')`
  ).run();
  await DB.prepare("INSERT INTO user_clients (user_id, client_id) VALUES (2,1),(3,1),(4,1)").run();
  // revisions: one of mine on client 1, one by the owner on client 1, one of mine on client 2 (not my client), one still pending
  await DB.prepare(
    `INSERT INTO approval_requests (id,client_id,title,status,created_by) VALUES
     (1,1,'Reel A','changes_requested',3),(2,1,'Reel B','changes_requested',1),(3,2,'Reel C','changes_requested',3),(4,1,'Reel D','pending',3)`
  ).run();
  // alerts: two open on client 1 (one of a type the Ads tab hides), one acknowledged, one on client 2
  await DB.prepare("INSERT INTO ad_accounts (id,client_id,meta_account_id) VALUES (1,1,'act_1'),(2,2,'act_2')").run();
  await DB.prepare(
    `INSERT INTO alerts (ad_account_id,type,message,acknowledged) VALUES
     (1,'creative_fatigue','x',0),(1,'zero_results','x',0),(1,'budget_pacing','x',1),(2,'creative_fatigue','x',0)`
  ).run();
  // follow-ups: late, in three days, next month (too far), done, and someone else's
  await DB.prepare(
    `INSERT INTO crm_tasks (id,wa_account_id,phone,title,due_date,assignee_user_id,done_at) VALUES
     (1,7,'628111','Call back',?,1,NULL),(2,7,'628222','Send price',?,1,NULL),(3,7,'628333','Later',?,1,NULL),
     (4,7,'628444','Done one',?,1,datetime('now')),(5,7,'628555','Not mine',?,4,NULL)`
  ).bind(day(-2), day(3), day(30), day(-1), day(1)).run();
  const env: any = { DB, JWT_SECRET: "test-secret" };
  const get = async (userId: number, q = "") => {
    const res = await app.request(HOST + "/api/admin/my-work" + q, { headers: { cookie: await sessionCookie(env, userId, HOST) } }, env);
    assert.equal(res.status, 200);
    return (await res.json()) as any;
  };
  return { get };
}

test("each role gets only its own parts", async () => {
  const { get } = await setup();
  const ads = await get(2);
  assert.deepEqual(Object.keys(ads).sort(), ["alerts", "today"]);
  assert.deepEqual(ads.alerts, [{ client_id: 1, client_name: "A", open: 1 }], "open, shown types, own clients only");

  const content = await get(3);
  assert.deepEqual(Object.keys(content).sort(), ["mentions", "revisions", "today"]);
  assert.deepEqual(content.revisions.map((r: any) => r.id), [1], "mine, sent back, own clients only");

  const crm = await get(4);
  assert.deepEqual(Object.keys(crm).sort(), ["followups", "followups_error", "today"]);
  assert.deepEqual(crm.followups, [], "without the gateway, no number can be checked, so nothing is shown");
  assert.equal(crm.followups_error, true);
});

test("an owner sees every part, mine by default and everyone's with ?all=1", async () => {
  const { get } = await setup();
  const mine = await get(1);
  assert.deepEqual(mine.revisions.map((r: any) => r.id), [2]);
  assert.deepEqual(mine.followups.map((f: any) => [f.id, f.overdue]), [[1, true], [2, false]], "late and this week, open, mine");
  assert.equal(mine.alerts.length, 2);

  const all = await get(1, "?all=1");
  assert.deepEqual(all.revisions.map((r: any) => r.id).sort(), [1, 2, 3]);
  assert.deepEqual(all.followups.map((f: any) => f.id), [1, 5, 2]);
});

test("?all=1 is ignored for anyone but an owner", async () => {
  const { get } = await setup();
  assert.deepEqual((await get(3, "?all=1")).revisions.map((r: any) => r.id), [1]);
});
