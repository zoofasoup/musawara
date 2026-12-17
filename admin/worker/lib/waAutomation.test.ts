import test from "node:test";
import assert from "node:assert/strict";
import { makeDb } from "../testkit/d1.ts";
import { app } from "../index.ts";
import { parseGatewayMessage, waSender, compositeSender } from "./waAutomation.ts";
import { FakeSender } from "./automation.ts";

const HOST = "https://app.musawara.id";
const SECRET = "wa-secret";
const NOW = Math.floor(Date.now() / 1000);

type Call = { url: string; headers: Record<string, string>; text: string | null };
let calls: Call[] = [];
let sendStatus = 200;
const realFetch = globalThis.fetch;
function fakeGateway() {
  calls = []; sendStatus = 200;
  globalThis.fetch = (async (url: any, init: any = {}) => {
    const u = String(url);
    if (u.endsWith("/api/accounts")) return new Response(JSON.stringify([{ id: 1, client_id: "1" }, { id: 2, client_id: null }]), { status: 200, headers: { "content-type": "application/json" } });
    const h: Record<string, string> = {};
    for (const [k, v] of Object.entries(init.headers ?? {})) h[k.toLowerCase()] = String(v);
    calls.push({ url: u, headers: h, text: init.body instanceof FormData ? String(init.body.get("text")) : null });
    return new Response(JSON.stringify(sendStatus === 200 ? { ok: true } : { error: "x" }), { status: sendStatus });
  }) as any;
}
test.afterEach(() => { globalThis.fetch = realFetch; });

async function setup(opts: { daily_limit?: number; keywords?: string[] } = {}) {
  const DB = makeDb();
  await DB.prepare("INSERT INTO clients (id,name,slug) VALUES (1,'A','a')").run();
  await DB.prepare(`INSERT INTO automations (client_id,name,channel,trigger_type,trigger_json,action_json,enabled,daily_limit) VALUES (1,'n','whatsapp','dm_keyword',?,?,1,?)`)
    .bind(JSON.stringify({ keywords: opts.keywords ?? ["harga"], match: "contains" }), JSON.stringify({ steps: [{ type: "send_dm", text: "Halo, ini harganya" }, { type: "send_link", url: "https://x.id/p", text: "Katalog" }] }), opts.daily_limit ?? 200).run();
  const env: any = { DB, JWT_SECRET: "j", WA_GATEWAY_URL: "https://gw.test", WA_GATEWAY_TOKEN: "gt", WA_AUTOMATION_SECRET: SECRET };
  return { DB, env };
}
const msg = (o: any = {}) => ({ account_id: 1, wa_id: "m1", phone: "6281234567890", from_me: 0, body: "Kak, harga berapa?", ts: NOW, ...o });
const post = (env: any, b: unknown, secret: string | null = SECRET) =>
  app.request(HOST + "/api/webhooks/whatsapp", { method: "POST", headers: { "content-type": "application/json", ...(secret ? { "x-wa-automation-secret": secret } : {}) }, body: JSON.stringify(b) }, env);
const runs = async (DB: any) => (await DB.prepare("SELECT status, reason, sender_ref FROM automation_runs ORDER BY id").all()).results.map((r: any) => ({ ...r })) as any[];

test("parseGatewayMessage: normalizes a person's message and drops everything else", () => {
  const ev = parseGatewayMessage(msg(), NOW)!;
  assert.deepEqual({ ...ev }, { channel: "whatsapp", kind: "dm", account_id: "1", external_id: "1:m1", sender_ref: "6281234567890", text: "Kak, harga berapa?" });
  assert.equal(parseGatewayMessage(msg({ from_me: 1 }), NOW), null);
  assert.equal(parseGatewayMessage(msg({ phone: "12036302@g.us" }), NOW), null);
  assert.equal(parseGatewayMessage(msg({ phone: "status@broadcast" }), NOW), null);
  assert.equal(parseGatewayMessage(msg({ is_group: true }), NOW), null);
  assert.equal(parseGatewayMessage(msg({ chat_id: "120363@g.us" }), NOW), null);
  assert.equal(parseGatewayMessage(msg({ chat_id: "x@broadcast" }), NOW), null);
  assert.equal(parseGatewayMessage(msg({ ts: NOW - 3600 }), NOW), null, "replayed after a reconnect");
  assert.equal(parseGatewayMessage(msg({ wa_id: "" }), NOW), null);
});

test("bad, missing or unset secret is 401 and nothing runs", async () => {
  fakeGateway();
  const { env, DB } = await setup();
  assert.equal((await post(env, msg(), "wrong")).status, 401);
  assert.equal((await post(env, msg(), null)).status, 401);
  assert.equal((await post({ ...env, WA_AUTOMATION_SECRET: undefined }, msg(), "")).status, 401);
  assert.equal((await post({ ...env, WA_AUTOMATION_SECRET: undefined }, msg(), "anything")).status, 401);
  assert.equal(calls.length, 0);
  assert.equal((await runs(DB)).length, 0);
});

test("a matching keyword sends both steps through the gateway as the number, and stores only the phone", async () => {
  fakeGateway();
  const { env, DB } = await setup();
  const res = await post(env, msg());
  assert.equal(res.status, 200);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, "https://gw.test/api/conversations/6281234567890");
  assert.equal(calls[0].headers.authorization, "Bearer gt");
  assert.equal(calls[0].headers["x-wa-account"], "1");
  assert.equal(calls[0].text, "Halo, ini harganya");
  assert.equal(calls[1].text, "Katalog\nhttps://x.id/p");
  const r = await runs(DB);
  assert.deepEqual(r, [{ status: "sent", reason: null, sender_ref: "6281234567890" }]);
  const row = await DB.prepare("SELECT * FROM automation_runs").first<any>();
  assert.ok(!JSON.stringify(row).includes("harga berapa"), "message text is never stored");
});

test("no keyword match, or a number with no client, sends nothing", async () => {
  fakeGateway();
  const { env, DB } = await setup();
  await post(env, msg({ body: "selamat pagi" }));
  await post(env, msg({ account_id: 2, wa_id: "m2" })); // number not linked to a client
  await post(env, msg({ account_id: 99, wa_id: "m3" })); // unknown number
  assert.equal(calls.length, 0);
  assert.equal((await runs(DB)).length, 0);
});

test("the same message delivered twice answers once", async () => {
  fakeGateway();
  const { env, DB } = await setup();
  await post(env, msg());
  await post(env, msg());
  assert.equal(calls.length, 2, "two steps once, not four");
  assert.equal((await runs(DB)).length, 1);
  await post(env, msg({ wa_id: "m9" })); // a new message is a new run
  assert.equal(calls.length, 4);
});

test("groups, broadcast lists, our own messages and old messages are ignored", async () => {
  fakeGateway();
  const { env, DB } = await setup();
  await post(env, msg({ wa_id: "g", chat_id: "1203@g.us" }));
  await post(env, msg({ wa_id: "b", phone: "status@broadcast" }));
  await post(env, msg({ wa_id: "o", from_me: 1 }));
  await post(env, msg({ wa_id: "old", ts: NOW - 7200 }));
  assert.equal(calls.length, 0);
  assert.equal((await runs(DB)).length, 0);
});

test("the automation's own daily limit stops the next reply", async () => {
  fakeGateway();
  const { env, DB } = await setup({ daily_limit: 1 });
  await post(env, msg({ wa_id: "a" }));
  await post(env, msg({ wa_id: "b", phone: "6285550001111" }));
  assert.equal(calls.length, 2, "only the first person was answered");
  assert.deepEqual((await runs(DB)).map((r) => r.reason), [null, "daily_limit"]);
});

test("the gateway's daily limit (429) is a skip, not a failure; a disconnected number is a failure", async () => {
  fakeGateway();
  const { env, DB } = await setup();
  sendStatus = 429;
  await post(env, msg({ wa_id: "a" }));
  sendStatus = 503;
  await post(env, msg({ wa_id: "b" }));
  const r = await runs(DB);
  assert.deepEqual(r.map((x) => [x.status, x.reason]), [["failed", "daily_limit"], ["failed", "wa_not_connected"]]);
});

test("waSender refuses non-person targets, other channels and kinds, and an unconfigured gateway", async () => {
  fakeGateway();
  const s = waSender({ WA_GATEWAY_URL: "https://gw.test", WA_GATEWAY_TOKEN: "t" } as any);
  const base = { channel: "whatsapp", accountId: "1", pageId: null, kind: "dm", text: "x" } as const;
  assert.deepEqual(await s.send({ ...base, recipient: { userId: "1203@g.us" } }), { ok: false, reason: "no_target" });
  assert.deepEqual(await s.send({ ...base, recipient: { userId: "status@broadcast" } }), { ok: false, reason: "no_target" });
  assert.deepEqual(await s.send({ ...base, recipient: { commentId: "c" } }), { ok: false, reason: "no_target" });
  assert.deepEqual(await s.send({ ...base, kind: "public_reply", recipient: { userId: "628123456789" } }), { ok: false, reason: "unsupported" });
  assert.deepEqual(await s.send({ ...base, channel: "instagram", recipient: { userId: "628123456789" } }), { ok: false, reason: "wrong_channel" });
  assert.deepEqual(await waSender({} as any).send({ ...base, recipient: { userId: "628123456789" } }), { ok: false, reason: "gateway_unconfigured" });
  assert.equal(calls.length, 0);
});

test("compositeSender routes by channel", async () => {
  const wa = new FakeSender(), other = new FakeSender();
  const c = compositeSender(wa, other);
  await c.send({ channel: "whatsapp", accountId: "1", pageId: null, kind: "dm", text: "a", recipient: { userId: "1" } });
  await c.send({ channel: "instagram", accountId: "9", pageId: "p", kind: "dm", text: "b", recipient: { userId: "2" } });
  assert.equal(wa.sent.length, 1);
  assert.equal(other.sent.length, 1);
});
