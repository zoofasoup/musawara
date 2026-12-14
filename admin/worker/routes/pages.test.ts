import test from "node:test";
import assert from "node:assert/strict";
import { makeDb } from "../testkit/d1.ts";
import { sessionCookie } from "../testkit/session.ts";
import { app } from "../index.ts";
import { backfillProjectPages } from "../lib/pages.ts";

const TEAM = "https://app.musawara.id";
const json = async (r: Response) => (await r.json()) as any;

async function setup() {
  const DB = makeDb();
  await DB.prepare("INSERT INTO clients (id,name,slug) VALUES (1,'Musafar','m'),(2,'NurAlive','n')").run();
  await DB.prepare(
    "INSERT INTO users (id,email,password_hash,name,role,staff_role) VALUES (1,'o@x.test','h','Owner','admin','owner'),(2,'c@x.test','h','Cici','admin','content'),(3,'a@x.test','h','Ads','admin','ads')"
  ).run();
  await DB.prepare("INSERT INTO user_clients (user_id, client_id) VALUES (2,1),(3,1)").run();
  await DB.prepare("INSERT INTO projects (id,client_id,title,start_date,end_date,notes) VALUES (1,1,'Umroh','2026-12-01','2027-02-11','Goal\nSecond line'),(2,2,'Padel','2026-12-01','2026-12-30','')").run();
  const env: any = { DB, JWT_SECRET: "test-secret-test-secret-test-secret-00" };
  const call = async (uid: number, method: string, path: string, body?: unknown) =>
    app.request(TEAM + "/api/admin" + path, { method, headers: { "content-type": "application/json", cookie: await sessionCookie(env, uid, TEAM) }, body: body === undefined ? undefined : JSON.stringify(body) }, env);
  return { DB, call };
}

test("backfill gives every project one page with its notes as the document, and running it again changes nothing", async () => {
  const { DB } = await setup();
  assert.equal(await backfillProjectPages(DB), 2);
  assert.equal(await backfillProjectPages(DB), 0, "second run creates nothing");
  const docs = (await DB.prepare("SELECT p.project_id, d.body_json, d.version FROM documents d JOIN pages p ON p.id=d.page_id ORDER BY p.project_id").all<any>()).results;
  assert.equal(docs.length, 2);
  assert.deepEqual(JSON.parse(docs[0].body_json).map((n: any) => n.children[0].text), ["Goal", "Second line"]);
  assert.equal(docs[0].version, 1);
  assert.equal((await DB.prepare("SELECT COUNT(*) n FROM databases").first<any>())!.n, 4, "tasks + content database per project");
  assert.equal((await DB.prepare("SELECT COUNT(*) n FROM views").first<any>())!.n, 8, "Table + Board each");
});

test("an edited document is never overwritten by a later backfill or ensure", async () => {
  const { DB, call } = await setup();
  const got = await json(await call(2, "GET", "/pages/project/1"));
  assert.equal((await call(2, "PUT", `/pages/${got.page.id}/document`, { body: [{ type: "p", children: [{ text: "mine" }] }], version: 1 })).status, 200);
  await backfillProjectPages(DB);
  const again = await json(await call(2, "GET", "/pages/project/1"));
  assert.equal(again.page.id, got.page.id);
  assert.equal(again.document.body[0].children[0].text, "mine");
  assert.equal(again.document.version, 2);
  assert.equal(again.databases.length, 2);
  assert.equal(again.databases[0].views.length, 2, "views are not duplicated");
});

test("saving is compare-and-set on the version: a stale save is refused and nothing is lost", async () => {
  const { DB, call } = await setup();
  const { page } = await json(await call(2, "GET", "/pages/project/1"));
  const save = (text: string, version: number) => call(2, "PUT", `/pages/${page.id}/document`, { body: [{ type: "p", children: [{ text }] }], version });
  assert.deepEqual(await json(await save("first", 1)), { version: 2 });
  const stale = await save("late", 1);
  assert.equal(stale.status, 409);
  assert.equal((await json(stale)).version, 2);
  assert.equal(JSON.parse((await DB.prepare("SELECT body_json FROM documents WHERE page_id=?").bind(page.id).first<any>())!.body_json)[0].children[0].text, "first");
  assert.deepEqual(await json(await save("second", 2)), { version: 3 });
  assert.equal((await DB.prepare("SELECT COUNT(*) n FROM page_versions WHERE page_id=?").bind(page.id).first<any>())!.n, 1, "one snapshot per 10 minutes");
});

test("saving a project page keeps a plain-text copy in projects.notes for rollback", async () => {
  const { DB, call } = await setup();
  const { page } = await json(await call(2, "GET", "/pages/project/1"));
  const body = [{ type: "h1", children: [{ text: "Goal" }] }, { type: "p", children: [{ text: "Launch " }, { text: "now", bold: true }] }];
  assert.equal((await call(2, "PUT", `/pages/${page.id}/document`, { body, version: 1 })).status, 200);
  assert.equal((await DB.prepare("SELECT notes FROM projects WHERE id=1").first<any>())!.notes, "Goal\nLaunch now");
});

test("bad documents are refused", async () => {
  const { call } = await setup();
  const { page } = await json(await call(2, "GET", "/pages/project/1"));
  const put = (body: unknown) => call(2, "PUT", `/pages/${page.id}/document`, body);
  assert.equal((await put({ body: "text", version: 1 })).status, 400);
  assert.equal((await put({ body: [{ type: "p" }], version: 1 })).status, 400);
  assert.equal((await put({ body: [], version: "1" })).status, 400);
});

test("a team member only reaches pages of their own brands; Ads has no content feature; backfill is Owner only", async () => {
  const { call } = await setup();
  assert.equal((await call(2, "GET", "/pages/project/2")).status, 404, "other brand");
  assert.equal((await call(3, "GET", "/pages/project/1")).status, 403, "Ads has no content feature");
  assert.equal((await call(2, "POST", "/pages/backfill")).status, 403);
  const other = await json(await call(1, "GET", "/pages/project/2"));
  assert.equal((await call(2, "GET", `/pages/${other.page.id}`)).status, 404);
  assert.equal((await call(2, "PUT", `/pages/${other.page.id}/document`, { body: [], version: 1 })).status, 404);
  assert.equal((await call(1, "GET", "/pages/project/999")).status, 404);
  assert.deepEqual(await json(await call(1, "POST", "/pages/backfill")), { created: 1 }, "owner's visit created project 2's page, so only project 1 is left");
});

test("a task gets one body page on first use, the same one every time, and only for reachable tasks", async () => {
  const { DB, call } = await setup();
  await DB.prepare("INSERT INTO tasks (id,client_id,title,project_id) VALUES (30,1,'Poster',1),(31,2,'Other',NULL)").run();
  const a = await json(await call(2, "GET", "/pages/task/30"));
  const b = await json(await call(2, "GET", "/pages/task/30"));
  assert.equal(a.page.id, b.page.id);
  assert.equal(a.page.project_id, 1);
  assert.equal((await DB.prepare("SELECT COUNT(*) n FROM documents WHERE task_id=30").first<any>())!.n, 1);
  assert.equal((await call(2, "PUT", `/pages/${a.page.id}/document`, { body: [{ type: "p", children: [{ text: "steps" }] }], version: 1 })).status, 200);
  assert.equal((await DB.prepare("SELECT notes FROM projects WHERE id=1").first<any>())!.notes, "Goal\nSecond line", "a task body never touches the project's notes");
  assert.equal((await call(2, "GET", "/pages/task/31")).status, 404, "other brand");
  assert.equal((await call(2, "GET", "/pages/task/999")).status, 404);
  assert.equal((await call(3, "GET", "/pages/task/30")).status, 403, "Ads has no content feature");
});

test("saved views: create, rename, change filters, delete; unknown settings are dropped and the last view stays", async () => {
  const { call } = await setup();
  const got = await json(await call(2, "GET", "/pages/project/1"));
  const db = got.databases.find((d: any) => d.source === "tasks");
  const made = await json(await call(2, "POST", "/pages/views", { database_id: db.id, name: "Mine, by due", kind: "table", config: { owner: "2", sort: "due", group: "status", evil: "x", status: "nope" } }));
  const after = await json(await call(2, "GET", "/pages/project/1"));
  const view = after.databases.find((d: any) => d.source === "tasks").views.find((v: any) => v.id === made.id);
  assert.deepEqual(JSON.parse(view.config_json), { owner: "2", status: "", q: "", sort: "due", group: "status" });
  assert.equal((await call(2, "PATCH", `/pages/views/${made.id}`, { name: "Renamed" })).status, 200);
  assert.equal((await call(2, "PATCH", `/pages/views/${made.id}`, {})).status, 400);
  assert.equal((await call(2, "POST", "/pages/views", { database_id: db.id, name: " ", kind: "table" })).status, 400);
  assert.equal((await call(2, "POST", "/pages/views", { database_id: db.id, name: "x", kind: "calendar" })).status, 400);
  assert.equal((await call(2, "DELETE", `/pages/views/${made.id}`)).status, 200);
  for (const v of db.views.slice(1)) assert.equal((await call(2, "DELETE", `/pages/views/${v.id}`)).status, 200);
  assert.equal((await call(2, "DELETE", `/pages/views/${db.views[0].id}`)).status, 400, "the last view stays");
});

test("views of another brand's page are out of reach", async () => {
  const { call } = await setup();
  const other = await json(await call(1, "GET", "/pages/project/2"));
  const db = other.databases[0];
  assert.equal((await call(2, "POST", "/pages/views", { database_id: db.id, name: "x", kind: "table" })).status, 404);
  assert.equal((await call(2, "PATCH", `/pages/views/${db.views[0].id}`, { name: "x" })).status, 404);
  assert.equal((await call(2, "DELETE", `/pages/views/${db.views[0].id}`)).status, 404);
});

test("an @mention in a saved page reaches the person once, never the writer, never someone outside the brand", async () => {
  const { DB, call } = await setup();
  const { page } = await json(await call(1, "GET", "/pages/project/1"));
  const doc = (...ids: number[]) => [{ type: "p", children: [{ text: "hi " }, ...ids.map((userId) => ({ type: "mention", userId, value: "x", children: [{ text: "" }] }))] }];
  assert.equal((await call(1, "PUT", `/pages/${page.id}/document`, { body: doc(2, 1, 3), version: 1 })).status, 200);
  const rows = (await DB.prepare("SELECT user_id, by_user_id FROM mentions WHERE page_id=? ORDER BY user_id").bind(page.id).all<any>()).results;
  assert.deepEqual(rows.map((r) => ({ ...r })), [{ user_id: 2, by_user_id: 1 }], "Cici (content, on the brand) is told; the writer and Ads are not");
  assert.equal((await call(1, "PUT", `/pages/${page.id}/document`, { body: doc(2), version: 2 })).status, 200);
  assert.equal((await DB.prepare("SELECT COUNT(*) n FROM mentions").first<any>())!.n, 1, "saving again does not repeat it");
  const work = await json(await call(2, "GET", "/my-work"));
  assert.equal(work.mentions.length, 1);
  assert.equal(work.mentions[0].project_id, 1);
  assert.equal(work.mentions[0].by_name, "Owner");
  assert.deepEqual(await json(await call(2, "POST", "/my-work/mentions/seen", {})), { seen: 1 });
  assert.equal((await json(await call(2, "GET", "/my-work"))).mentions.length, 0);
  const other = await json(await call(1, "GET", "/pages/project/2"));
  await call(1, "PUT", `/pages/${other.page.id}/document`, { body: doc(2), version: 1 });
  assert.equal((await DB.prepare("SELECT COUNT(*) n FROM mentions WHERE page_id=?").bind(other.page.id).first<any>())!.n, 0, "Cici has no access to brand 2");
});
