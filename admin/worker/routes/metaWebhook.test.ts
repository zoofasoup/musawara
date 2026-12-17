import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { makeDb } from "../testkit/d1.ts";
import { app } from "../index.ts";
import { FakeSender, deps } from "../lib/automation.ts";

const HOST = "https://app.musawara.id";
const SECRET = "app-secret";
const sign = (body: string, secret = SECRET) => "sha256=" + createHmac("sha256", secret).update(body).digest("hex");

async function setup() {
  const DB = makeDb();
  await DB.prepare("INSERT INTO clients (id,name,slug) VALUES (1,'A','a')").run();
  await DB.prepare("INSERT INTO channels (client_id,platform,external_id,page_id) VALUES (1,'instagram','IG1','P1')").run();
  await DB.prepare(
    `INSERT INTO automations (client_id,name,channel,trigger_type,trigger_json,action_json,enabled) VALUES (1,'n','instagram','comment_keyword',?,?,1)`
  ).bind(JSON.stringify({ keywords: ["info"], match: "contains" }), JSON.stringify({ steps: [{ type: "send_dm", text: "hi" }] })).run();
  const env: any = { DB, JWT_SECRET: "j", META_APP_SECRET: SECRET, META_WEBHOOK_VERIFY_TOKEN: "vt" };
  return { DB, env };
}
const body = JSON.stringify({ object: "instagram", entry: [{ id: "IG1", changes: [{ field: "comments", value: { id: "c1", text: "info pls", from: { id: "U1" }, media: { id: "M" } } }] }] });
const post = (env: any, b: string, sig?: string) => app.request(HOST + "/api/webhooks/meta", { method: "POST", headers: { "content-type": "application/json", ...(sig ? { "x-hub-signature-256": sig } : {}) }, body: b }, env);

test("GET verification: right token echoes the challenge, anything else is refused", async () => {
  const { env } = await setup();
  const get = (q: string, e = env) => app.request(`${HOST}/api/webhooks/meta?${q}`, {}, e);
  const ok = await get("hub.mode=subscribe&hub.verify_token=vt&hub.challenge=12345");
  assert.equal(ok.status, 200);
  assert.equal(await ok.text(), "12345");
  assert.equal((await get("hub.mode=subscribe&hub.verify_token=bad&hub.challenge=1")).status, 403);
  assert.equal((await get("hub.mode=subscribe&hub.challenge=1")).status, 403);
  assert.equal((await get("hub.mode=subscribe&hub.verify_token=&hub.challenge=1", { ...env, META_WEBHOOK_VERIFY_TOKEN: undefined })).status, 403);
});

test("POST: unsigned, wrongly signed, or no app secret configured is 401 and runs nothing", async () => {
  const { env, DB } = await setup();
  const fake = new FakeSender();
  const real = deps.makeSender; deps.makeSender = () => fake;
  try {
    assert.equal((await post(env, body)).status, 401);
    assert.equal((await post(env, body, sign(body, "other"))).status, 401);
    assert.equal((await post(env, body, "sha256=zz")).status, 401);
    assert.equal((await post({ ...env, META_APP_SECRET: undefined }, body, sign(body))).status, 401);
    assert.equal((await post(env, body + " ", sign(body))).status, 401, "a changed body fails");
    assert.equal(fake.sent.length, 0);
    assert.equal((await DB.prepare("SELECT COUNT(*) n FROM automation_runs").first<any>()).n, 0);
  } finally { deps.makeSender = real; }
});

test("POST: a signed comment runs the matching automation once; a Meta retry is not sent twice; junk still answers 200", async () => {
  const { env, DB } = await setup();
  const fake = new FakeSender();
  const real = deps.makeSender; deps.makeSender = () => fake;
  try {
    assert.equal((await post(env, body, sign(body))).status, 200);
    assert.equal((await post(env, body, sign(body))).status, 200);
    assert.equal(fake.sent.length, 1);
    assert.deepEqual(fake.sent[0].recipient, { commentId: "c1" });
    const run = await DB.prepare("SELECT sender_ref, status FROM automation_runs").first<any>();
    assert.deepEqual({ ...run }, { sender_ref: "U1", status: "sent" });
    assert.equal((await post(env, "not json", sign("not json"))).status, 200);
    const other = JSON.stringify({ object: "page", entry: [] });
    assert.equal((await post(env, other, sign(other))).status, 200);
  } finally { deps.makeSender = real; }
});

test("POST without a Meta token or permission records skipped / no_permission", async () => {
  const { env, DB } = await setup();
  assert.equal((await post(env, body, sign(body))).status, 200);
  const run = await DB.prepare("SELECT status, reason FROM automation_runs").first<any>();
  assert.deepEqual({ ...run }, { status: "skipped", reason: "no_permission" });
});

test("the webhook is the only public API route besides health and auth: others still need a login", async () => {
  const { env } = await setup();
  assert.equal((await app.request(HOST + "/api/admin/automations", {}, env)).status, 401);
});
