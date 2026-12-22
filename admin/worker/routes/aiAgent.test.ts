import test from "node:test";
import assert from "node:assert/strict";
import { makeDb } from "../testkit/d1.ts";
import { sessionCookie } from "../testkit/session.ts";
import { app } from "../index.ts";

const TEAM = "https://app.musawara.id";

async function setup() {
  const DB = makeDb();
  await DB.prepare("INSERT INTO clients (id,name,slug) VALUES (1,'Musafar','m'),(2,'NurAlive','n')").run();
  await DB.prepare(
    `INSERT INTO users (id,email,password_hash,name,role,staff_role) VALUES
     (1,'owner@x.test','h','Olivia Owner','admin','owner'), (2,'crm@x.test','h','Cris Crm','admin','crm'), (3,'other@x.test','h','Other Crm','admin','crm')`
  ).run();
  await DB.prepare("INSERT INTO user_clients (user_id, client_id) VALUES (2,1),(3,2)").run();
  const env: any = { DB, JWT_SECRET: "test-secret-test-secret-test-secret-00", WA_GATEWAY_URL: "https://gw.test", WA_GATEWAY_TOKEN: "t" };
  const real = globalThis.fetch;
  globalThis.fetch = (async () => Response.json([{ id: 2, client_id: "1" }, { id: 3, client_id: "2" }])) as any;
  const call = async (uid: number, method: string, path: string, body?: unknown) =>
    app.request(TEAM + "/api/ai" + path, { method, headers: { "content-type": "application/json", cookie: await sessionCookie(env, uid, TEAM) }, body: body === undefined ? undefined : JSON.stringify(body) }, env);
  return { DB, call, done: () => { globalThis.fetch = real; } };
}
const json = async (r: Response) => (await r.json()) as any;

test("agent: created off on first use, an Owner changes mode and switches, a CRM member can read but not change", async () => {
  const { call, done } = await setup();
  try {
    const first = await json(await call(2, "GET", "/agent?account=2"));
    assert.equal(first.mode, "off");
    assert.equal(first.channel, "whatsapp");
    assert.deepEqual(first.settings, {});
    assert.equal((await call(2, "PUT", "/agent?account=2", { mode: "live" })).status, 403, "only an Owner changes the agent");
    assert.equal((await call(1, "PUT", "/agent?account=2", { mode: "bogus" })).status, 400);
    assert.equal((await call(1, "PUT", "/agent?account=2", { settings: { "bad id": true } })).status, 400);
    assert.equal((await call(1, "PUT", "/agent?account=2", { settings: { first: "yes" } })).status, 400);
    const a = await json(await call(1, "PUT", "/agent?account=2", { mode: "testing", settings: { "reply-before": true } }));
    assert.equal(a.mode, "testing");
    const b = await json(await call(1, "PUT", "/agent?account=2", { settings: { simple: false } }));
    assert.deepEqual(b.settings, { "reply-before": true, simple: false }, "switches merge, they do not replace");
    assert.equal((await json(await call(2, "GET", "/agent?account=2"))).mode, "testing");
  } finally { done(); }
});

test("agent: each number has its own agent and a member cannot reach another brand's number", async () => {
  const { call, done } = await setup();
  try {
    await call(1, "PUT", "/agent?account=2", { mode: "live" });
    assert.equal((await json(await call(1, "GET", "/agent?account=3"))).mode, "off", "number 3 has its own agent");
    assert.equal((await call(3, "GET", "/agent?account=2")).status, 403, "other brand's CRM member");
    assert.equal((await call(2, "GET", "/agent")).status, 400, "a number is required");
  } finally { done(); }
});

test("assistant chats: create, add a message (the reply is stored with it), list, read, delete; scoped to the number", async () => {
  const { call, done } = await setup();
  try {
    const { id } = await json(await call(2, "POST", "/chats?account=2", {}));
    assert.equal((await json(await call(2, "GET", `/chats/${id}?account=2`))).title, "New chat");
    assert.equal((await call(2, "POST", `/chats/${id}/messages?account=2`, { text: "   " })).status, 400);
    assert.equal((await call(2, "POST", `/chats/${id}/messages?account=2`, { text: "Make the greeting shorter" })).status, 201);
    const chat = await json(await call(2, "GET", `/chats/${id}?account=2`));
    assert.equal(chat.title, "Make the greeting shorter", "an untitled chat takes its first message as the title");
    assert.deepEqual(chat.messages.map((m: any) => m.who), ["you", "ai"]);
    assert.equal((await json(await call(2, "GET", "/chats?account=2"))).chats.length, 1);
    await call(1, "GET", "/agent?account=3");
    assert.equal((await call(1, "GET", `/chats/${id}?account=3`)).status, 404, "a chat belongs to its number's agent");
    assert.equal((await call(2, "DELETE", `/chats/${id}?account=2`)).status, 200);
    assert.equal((await json(await call(2, "GET", "/chats?account=2"))).chats.length, 0);
  } finally { done(); }
});
