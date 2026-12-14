import test from "node:test";
import assert from "node:assert/strict";
import { makeDb } from "../testkit/d1.ts";
import { sessionCookie } from "../testkit/session.ts";
import { app } from "../index.ts";

const TEAM = "https://app.musawara.id";
const json = async (r: Response) => (await r.json()) as any;

async function setup() {
  const DB = makeDb();
  await DB.prepare("INSERT INTO clients (id,name,slug) VALUES (1,'Musafar','m'),(2,'Musa Other','n')").run();
  await DB.prepare("INSERT INTO users (id,email,password_hash,name,role,staff_role) VALUES (1,'o@x.test','h','Owner','admin','owner'),(2,'c@x.test','h','Cici','admin','content'),(3,'a@x.test','h','Ads','admin','ads')").run();
  await DB.prepare("INSERT INTO user_clients (user_id, client_id) VALUES (2,1),(3,1)").run();
  await DB.prepare("INSERT INTO projects (id,client_id,title,start_date,end_date) VALUES (1,1,'Umroh 2027','2026-12-01','2027-02-01'),(2,2,'Umroh Other','2026-12-01','2027-02-01')").run();
  await DB.prepare("INSERT INTO tasks (id,client_id,title) VALUES (1,1,'Umroh poster'),(2,2,'Umroh secret')").run();
  await DB.prepare("INSERT INTO content_plans (id,client_id,title,planned_date) VALUES (1,1,'Umroh reel','2026-12-10')").run();
  const env: any = { DB, JWT_SECRET: "test-secret-test-secret-test-secret-00" };
  const call = async (uid: number, q: string) => app.request(`${TEAM}/api/admin/search?q=${encodeURIComponent(q)}`, { headers: { cookie: await sessionCookie(env, uid, TEAM) } }, env);
  return { call };
}

test("search finds titles in the person's own brands only, by role", async () => {
  const { call } = await setup();
  const content = await json(await call(2, "umroh"));
  assert.deepEqual(content.projects.map((p: any) => p.title), ["Umroh 2027"]);
  assert.deepEqual(content.tasks.map((t: any) => t.title), ["Umroh poster"], "the other brand's task stays hidden");
  assert.deepEqual(content.cards.map((t: any) => t.title), ["Umroh reel"]);
  assert.deepEqual((await json(await call(2, "musa"))).clients.map((c: any) => c.name), ["Musafar"]);
  const ads = await json(await call(3, "umroh"));
  assert.deepEqual([ads.projects, ads.tasks, ads.cards], [[], [], []], "Ads has no content feature");
  assert.equal((await json(await call(1, "umroh"))).tasks.length, 2, "owner reaches every brand");
});

test("short or wildcard queries find nothing by accident", async () => {
  const { call } = await setup();
  assert.deepEqual((await json(await call(1, "u"))).tasks, []);
  assert.deepEqual((await json(await call(1, "%%"))).tasks, [], "percent signs are literal");
});
