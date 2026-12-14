import test from "node:test";
import assert from "node:assert/strict";
import { makeDb } from "../testkit/d1.ts";
import { sessionCookie } from "../testkit/session.ts";
import { app } from "../index.ts";

const TEAM = "https://app.musawara.id";
const json = async (r: Response) => (await r.json()) as any;

async function setup() {
  const DB = makeDb();
  await DB.prepare("INSERT INTO clients (id,name,slug) VALUES (1,'Musafar','m'),(2,'NurAlive','n')").run();
  await DB.prepare("INSERT INTO users (id,email,password_hash,name,role,staff_role) VALUES (1,'o@x.test','h','Owner','admin','owner'),(2,'c@x.test','h','Cici','admin','content'),(3,'d@x.test','h','Dina','admin','content'),(4,'a@x.test','h','Ads','admin','ads')").run();
  await DB.prepare("INSERT INTO user_clients (user_id, client_id) VALUES (2,1),(3,1),(4,1)").run();
  await DB.prepare("INSERT INTO projects (id,client_id,title,start_date,end_date) VALUES (1,1,'Umroh','2026-12-01','2027-02-01')").run();
  await DB.prepare("INSERT INTO tasks (id,client_id,title,project_id) VALUES (10,1,'Poster',1),(11,2,'Other',NULL)").run();
  const env: any = { DB, JWT_SECRET: "test-secret-test-secret-test-secret-00" };
  const call = async (uid: number, method: string, path: string, body?: unknown) =>
    app.request(TEAM + "/api/admin/time" + path, { method, headers: { "content-type": "application/json", cookie: await sessionCookie(env, uid, TEAM) }, body: body === undefined ? undefined : JSON.stringify(body) }, env);
  return { DB, call };
}

test("typed minutes roll up per task, project and brand; bad input and other brands are refused", async () => {
  const { call } = await setup();
  assert.equal((await call(2, "POST", "", { task_id: 10, minutes: 90, day: "2026-12-10", note: "brief" })).status, 201);
  assert.equal((await call(3, "POST", "", { task_id: 10, minutes: 30, day: "2026-12-11" })).status, 201);
  const byTask = await json(await call(2, "GET", "?task_id=10"));
  assert.equal(byTask.total_minutes, 120);
  assert.deepEqual(byTask.entries.map((e: any) => [e.user_name, e.minutes, e.project_id, e.client_id]), [["Dina", 30, 1, 1], ["Cici", 90, 1, 1]]);
  assert.equal((await json(await call(2, "GET", "?project_id=1"))).total_minutes, 120);
  assert.equal((await json(await call(2, "GET", "?client_id=1&from=2026-12-11"))).total_minutes, 30);
  const sum = await json(await call(1, "GET", "/summary"));
  assert.deepEqual(sum.rows.map((r: any) => [r.client_name, r.project_title, r.minutes]), [["Musafar", "Umroh", 120]]);
  for (const bad of [{ task_id: 10, minutes: 0 }, { task_id: 10, minutes: 1.5 }, { task_id: 10, minutes: 2000 }, { task_id: 10, minutes: 5, day: "x" }]) assert.equal((await call(2, "POST", "", bad)).status, 400);
  assert.equal((await call(2, "POST", "", { task_id: 11, minutes: 5 })).status, 404, "other brand");
  assert.equal((await call(4, "GET", "")).status, 403, "Ads has no content feature");
});

test("a timer saves minutes on stop, only one runs at a time, and nobody stops another person's", async () => {
  const { DB, call } = await setup();
  assert.equal((await call(2, "POST", "/start", { task_id: 10 })).status, 200);
  assert.equal((await DB.prepare("SELECT COUNT(*) n FROM time_entries WHERE started_at IS NOT NULL").first<any>())!.n, 1);
  await DB.prepare("UPDATE time_entries SET started_at=datetime('now','-45 minutes') WHERE user_id=2").run();
  assert.equal((await json(await call(2, "GET", ""))).running.task_id, 10);
  const again = await json(await call(2, "POST", "/start", { task_id: 10 }));
  assert.equal(again.stopped_minutes, 45, "starting another stops and saves the first");
  assert.equal((await call(3, "POST", "/stop")).status, 400, "Dina has no timer");
  const stopped = await json(await call(2, "POST", "/stop"));
  assert.ok(stopped.minutes >= 1, "a stop is never zero minutes");
  assert.equal((await json(await call(2, "GET", "?task_id=10"))).entries.length, 2);
  assert.equal((await json(await call(2, "GET", ""))).running, null);
});

test("an entry is deleted by its writer or an Owner, not by a colleague", async () => {
  const { call } = await setup();
  const mine = await json(await call(2, "POST", "", { task_id: 10, minutes: 10 }));
  assert.equal((await call(3, "DELETE", `/${mine.id}`)).status, 403);
  assert.equal((await call(2, "DELETE", `/${mine.id}`)).status, 200);
  const other = await json(await call(3, "POST", "", { task_id: 10, minutes: 10 }));
  assert.equal((await call(1, "DELETE", `/${other.id}`)).status, 200);
  assert.equal((await call(1, "DELETE", "/999")).status, 404);
});
