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
  await DB.prepare(
    "INSERT INTO users (id,email,password_hash,name,role,staff_role) VALUES (1,'o@x.test','h','Owner','admin','owner'),(2,'c@x.test','h','Cici','admin','content'),(3,'a@x.test','h','Ads','admin','ads')"
  ).run();
  await DB.prepare("INSERT INTO user_clients (user_id, client_id) VALUES (2,1),(3,1)").run();
  await DB.prepare("INSERT INTO content_plans (id,client_id,title,planned_date,campaign,owner_user_id,updated_at) VALUES (10,1,'Reel ibu','2026-12-10','Hari Ibu',2,'2026-11-01 00:00:00'),(11,2,'Padel','2026-12-10','',NULL,'2026-11-01 00:00:00')").run();
  await DB.prepare("INSERT INTO tasks (id,client_id,title,due_date) VALUES (20,1,'Poster','2026-12-12')").run();
  const env: any = { DB, JWT_SECRET: "test-secret-test-secret-test-secret-00" };
  const call = async (uid: number, method: string, path: string, body?: unknown) =>
    app.request(TEAM + "/api/admin" + path, { method, headers: { "content-type": "application/json", cookie: await sessionCookie(env, uid, TEAM) }, body: body === undefined ? undefined : JSON.stringify(body) }, env);
  return { DB, call };
}
const make = { client_id: 1, title: "Campaign Hari Ibu", start_date: "2026-12-01", end_date: "2026-12-22" };

test("a project collects cards and tasks of its own brand, and linking leaves the card's edit time alone", async () => {
  const { call, DB } = await setup();
  const created = await call(2, "POST", "/plan/projects", make);
  assert.equal(created.status, 201);
  const { id } = await json(created);
  const suggest = await json(await call(2, "GET", `/plan/projects/${id}/suggest`));
  assert.deepEqual(suggest.items.map((i: any) => [i.kind, i.id, i.match]), [["card", 10, true], ["task", 20, false]]);
  assert.equal((await json(await call(2, "POST", `/plan/projects/${id}/link`, { cards: [10, 11], tasks: [20] }))).changed, 2, "the other brand's card is ignored");
  assert.equal((await DB.prepare("SELECT updated_at FROM content_plans WHERE id=10").first<any>())!.updated_at, "2026-11-01 00:00:00");
  const detail = await json(await call(2, "GET", `/plan/projects/${id}`));
  assert.equal(detail.verdict.total, 2);
  assert.equal((await call(2, "PUT", "/tasks/20", { status: "done", owner_user_id: 2 })).status, 200);
  const list = await json(await call(2, "GET", "/plan/projects?month=2026-12"));
  assert.equal(list.projects[0].verdict.percent, 50);
  assert.equal((await json(await call(2, "GET", "/plan/projects?month=2027-02"))).projects.length, 0);
  assert.equal((await DB.prepare("SELECT assignee FROM tasks WHERE id=20").first<any>())!.assignee, "Cici", "choosing an owner keeps the name in step");
  const moved = await json(await call(2, "PATCH", `/plan/projects/${id}`, { end_date: "2026-12-05" }));
  assert.equal(moved.outside, 2, "items are reported, not moved");
  assert.equal((await call(2, "DELETE", `/plan/projects/${id}`)).status, 200);
  assert.equal((await DB.prepare("SELECT COUNT(*) n FROM content_plans WHERE id=10 AND project_id IS NULL").first<any>())!.n, 1, "items survive the project");
});

test("only the content team reaches projects, and only for their own brands; bad input is refused", async () => {
  const { call } = await setup();
  assert.equal((await call(3, "GET", "/plan/projects")).status, 403, "Ads has no content feature");
  assert.equal((await call(2, "POST", "/plan/projects", { ...make, client_id: 2 })).status, 403);
  assert.equal((await call(2, "POST", "/plan/projects", { ...make, end_date: "2026-11-01" })).status, 400);
  assert.equal((await call(2, "POST", "/plan/projects", { client_id: 1, title: "x" })).status, 400);
  const other = await json(await call(1, "POST", "/plan/projects", { ...make, client_id: 2 }));
  assert.equal((await call(2, "GET", `/plan/projects/${other.id}`)).status, 404);
  assert.equal((await call(2, "POST", "/tasks", { client_id: 1, title: "t", project_id: other.id })).status, 400, "another brand's project");
  assert.deepEqual((await json(await call(2, "GET", "/plan/projects"))).projects, []);
});

test("project results show ad numbers over the project's dates, for roles that may see ads only", async () => {
  const { call, DB } = await setup();
  await DB.prepare("INSERT INTO spend_entries (client_id, source, category, date, amount) VALUES (1,'shopee','ads','2026-12-05',150000),(1,'shopee','ads','2025-01-01',999999)").run();
  const id = (await json(await call(1, "POST", "/plan/projects", { ...make, start_date: "2026-12-01", end_date: "2026-12-22" }))).id;
  const r = await json(await call(1, "GET", `/plan/projects/${id}/results`));
  assert.equal(r.from, "2026-12-01");
  assert.equal(r.ad_spend, 150000, "only spend inside the project's dates");
  assert.equal((await call(2, "GET", `/plan/projects/${id}/results`)).status, 403, "Content does not see ad numbers");
  assert.equal((await call(1, "GET", "/plan/projects/9999/results")).status, 404);
  const future = (await json(await call(1, "POST", "/plan/projects", { ...make, start_date: "2999-01-01", end_date: "2999-02-01" }))).id;
  assert.equal((await json(await call(1, "GET", `/plan/projects/${future}/results`))).started, false);
});

test("a task can carry a start date, never later than its due date", async () => {
  const { call, DB } = await setup();
  const made = await json(await call(2, "POST", "/tasks", { client_id: 1, title: "Shoot", start_date: "2026-12-05", due_date: "2026-12-09" }));
  assert.equal(made.task.start_date, "2026-12-05");
  assert.equal((await call(2, "POST", "/tasks", { client_id: 1, title: "x", start_date: "2026-12-10", due_date: "2026-12-09" })).status, 400);
  assert.equal((await call(2, "PUT", `/tasks/${made.task.id}`, { start_date: "2026-12-12" })).status, 400, "checked against the stored due date");
  assert.equal((await call(2, "PUT", `/tasks/${made.task.id}`, { start_date: "2026-12-06", due_date: "2026-12-12" })).status, 200);
  assert.equal((await call(2, "PUT", `/tasks/${made.task.id}`, { start_date: null })).status, 200);
  assert.equal((await DB.prepare("SELECT start_date FROM tasks WHERE id=?").bind(made.task.id).first<any>())!.start_date, null);
  assert.equal((await call(2, "PUT", `/tasks/${made.task.id}`, { start_date: "soon" })).status, 400);
});
