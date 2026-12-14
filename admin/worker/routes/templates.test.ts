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
  await DB.prepare("INSERT INTO users (id,email,password_hash,name,role,staff_role) VALUES (1,'o@x.test','h','Owner','admin','owner'),(2,'c@x.test','h','Cici','admin','content')").run();
  await DB.prepare("INSERT INTO user_clients (user_id, client_id) VALUES (2,1)").run();
  await DB.prepare("INSERT INTO projects (id,client_id,title,start_date,end_date,notes) VALUES (1,1,'Ads setup','2026-12-01','2026-12-31','Step 1\nStep 2')").run();
  await DB.prepare("INSERT INTO tasks (client_id,title,project_id,due_date) VALUES (1,'Pixel','1','2026-12-03'),(1,'Creative','1','2026-12-10'),(1,'Undated',1,NULL)").run();
  const env: any = { DB, JWT_SECRET: "test-secret-test-secret-test-secret-00" };
  const call = async (uid: number, method: string, path: string, body?: unknown) =>
    app.request(TEAM + "/api/admin/templates" + path, { method, headers: { "content-type": "application/json", cookie: await sessionCookie(env, uid, TEAM) }, body: body === undefined ? undefined : JSON.stringify(body) }, env);
  return { DB, call };
}

test("an Owner turns a project into a template; anyone with content starts a new project from it with shifted dates", async () => {
  const { DB, call } = await setup();
  assert.equal((await call(2, "POST", "/from-project", { project_id: 1, title: "Ads SOP", template_kind: "ads" })).status, 403, "only an Owner makes templates");
  assert.equal((await call(1, "POST", "/from-project", { project_id: 1, title: "", template_kind: "ads" })).status, 400);
  assert.equal((await call(1, "POST", "/from-project", { project_id: 1, title: "x", template_kind: "nope" })).status, 400);
  const made = await json(await call(1, "POST", "/from-project", { project_id: 1, title: "Ads SOP", template_kind: "ads" }));
  assert.equal(made.tasks, 3);
  const list = await json(await call(2, "GET", ""));
  assert.deepEqual(list.templates.map((t: any) => [t.title, t.template_kind, t.duration_days, t.task_count]), [["Ads SOP", "ads", 30, 3]]);

  const used = await call(2, "POST", `/${made.id}/use`, { client_id: 1, title: "Ads for Ramadan", start_date: "2027-02-01" });
  assert.equal(used.status, 201);
  const { id } = await json(used);
  const p = (await DB.prepare("SELECT start_date, end_date FROM projects WHERE id=?").bind(id).first<any>())!;
  assert.deepEqual({ ...p }, { start_date: "2027-02-01", end_date: "2027-03-03" }, "same length as the original");
  const tasks = (await DB.prepare("SELECT title, due_date, status FROM tasks WHERE project_id=? ORDER BY due_date").bind(id).all<any>()).results.map((t) => ({ ...t }));
  assert.deepEqual(tasks, [{ title: "Undated", due_date: "2027-02-01", status: "todo" }, { title: "Pixel", due_date: "2027-02-03", status: "todo" }, { title: "Creative", due_date: "2027-02-10", status: "todo" }]);
  const doc = await DB.prepare("SELECT d.body_json FROM documents d JOIN pages g ON g.id=d.page_id WHERE g.project_id=?").bind(id).first<any>();
  assert.deepEqual(JSON.parse(doc!.body_json).map((n: any) => n.children[0].text), ["Step 1", "Step 2"]);
});

test("a template is used only for brands you reach, with sane dates; only an Owner deletes it", async () => {
  const { call } = await setup();
  const made = await json(await call(1, "POST", "/from-project", { project_id: 1, title: "SOP", template_kind: "onboarding" }));
  const use = (uid: number, body: object) => call(uid, "POST", `/${made.id}/use`, body);
  assert.equal((await use(2, { client_id: 2, title: "x", start_date: "2027-01-01" })).status, 403, "other brand");
  assert.equal((await use(2, { client_id: 1, title: "", start_date: "2027-01-01" })).status, 400);
  assert.equal((await use(2, { client_id: 1, title: "x", start_date: "soon" })).status, 400);
  assert.equal((await use(2, { client_id: 1, title: "x", start_date: "2027-01-10", end_date: "2027-01-01" })).status, 400);
  assert.equal((await call(2, "POST", "/999/use", { client_id: 1, title: "x", start_date: "2027-01-01" })).status, 404);
  assert.equal((await call(2, "DELETE", `/${made.id}`)).status, 403);
  assert.equal((await call(1, "DELETE", `/${made.id}`)).status, 200);
  assert.equal((await call(1, "DELETE", `/${made.id}`)).status, 404);
});
