// The MCP server: an AI client with the token reads the brand knowledge of every brand, and nothing else.
import test from "node:test";
import assert from "node:assert/strict";
import { makeDb } from "../testkit/d1.ts";
import { app } from "../index.ts";

const TOKEN = "t".repeat(40);

async function setup(env: Record<string, string> = { MCP_TOKEN: TOKEN }) {
  const DB = makeDb();
  await DB.prepare("INSERT INTO clients (id,name,slug) VALUES (1,'Alpha','alpha'),(2,'Beta','beta')").run();
  await DB.prepare("INSERT INTO brand_knowledge (client_id,section,body) VALUES (1,'voice','Friendly, never shouting.'),(2,'products','Umrah package, friendly price.'),(2,'audience','   ')").run();
  await DB.prepare("INSERT INTO brand_links (client_id,label,url) VALUES (1,'Logo','https://example.test/logo')").run();
  const full: any = { DB, JWT_SECRET: "test-secret", ...env };
  const send = (body: unknown, token: string | null = TOKEN, method = "POST") =>
    app.request("https://app.musawara.id/api/mcp", { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined }, full);
  const tool = async (name: string, args: unknown = {}) => ((await (await send({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } })).json()) as any).result;
  return { send, tool, DB };
}

const ping = { jsonrpc: "2.0", id: 1, method: "ping" };

test("without the right token nothing answers, and an unset or short secret switches it off", async () => {
  const { send } = await setup();
  assert.equal((await send(ping, null)).status, 401);
  assert.equal((await send(ping, "wrong")).status, 401);
  assert.equal((await (await setup({})).send(ping, "")).status, 401);
  assert.equal((await (await setup({ MCP_TOKEN: "short" })).send(ping, "short")).status, 401);
});

test("the handshake, the tool list and the methods it does not have", async () => {
  const { send } = await setup();
  const init: any = await (await send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } })).json();
  assert.equal(init.result.protocolVersion, "2025-06-18");
  assert.equal((await send({ jsonrpc: "2.0", method: "notifications/initialized" })).status, 202);
  const list: any = await (await send({ jsonrpc: "2.0", id: 2, method: "tools/list" })).json();
  assert.deepEqual(list.result.tools.map((t: any) => t.name), ["list_brands", "get_brand", "search_brands", "list_clients", "get_client_summary", "list_tasks", "create_task", "list_alerts"]);
  assert.equal(((await (await send({ jsonrpc: "2.0", id: 3, method: "resources/list" })).json()) as any).error.code, -32601);
  assert.equal((await send("{")).status, 400);
  assert.equal((await send(undefined, TOKEN, "GET")).status, 405);
});

test("brands are listed, read one at a time and searched across all", async () => {
  const { tool } = await setup();
  assert.match((await tool("list_brands")).content[0].text, /Alpha \(slug: alpha\): 1\/10[\s\S]*Beta \(slug: beta\): 1\/10/);
  const alpha = (await tool("get_brand", { brand: "ALPHA" })).content[0].text;
  assert.match(alpha, /## Voice and tone\n\nFriendly/);
  assert.match(alpha, /\[Logo\]\(https:\/\/example\.test\/logo\)/);
  assert.match(alpha, /Not written yet: Overview/);
  assert.doesNotMatch(alpha, /Umrah/);
  assert.equal((await tool("get_brand", { brand: "gamma" })).isError, true);
  const found = (await tool("search_brands", { query: "friendly" })).content[0].text;
  assert.match(found, /Alpha[\s\S]*Beta/);
});

test("platform tools need the token", async () => {
  const { send } = await setup();
  const call = { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "create_task", arguments: { client_id: 1, title: "x" } } };
  assert.equal((await send(call, null)).status, 401);
  assert.equal((await send(call, "wrong")).status, 401);
});

test("list_clients gives id and name only; summaries read the dashboard numbers", async () => {
  const { tool } = await setup2();
  const clients = JSON.parse((await tool("list_clients")).content[0].text).clients;
  assert.deepEqual(clients, [{ id: 1, name: "Alpha" }, { id: 2, name: "Beta" }]);
  const s = JSON.parse((await tool("get_client_summary", { client_id: 1, from: "2026-12-01", to: "2026-12-10" })).content[0].text);
  assert.equal(s.client.name, "Alpha");
  assert.equal(s.leads, 7);
  assert.equal(s.sales, 2);
  assert.equal(s.sales_value, 3000000);
  assert.equal(s.ad_spend, 1000000);
  assert.equal(s.roas, 3);
  assert.equal(s.cpa, 500000);
  assert.equal(JSON.parse((await tool("get_client_summary", { client_id: 1, from: "2026-11-01", to: "2026-11-02" })).content[0].text).sales, 0);
  });

test("bad input comes back as a tool error", async () => {
  const { tool } = await setup2();
  for (const [name, args] of [
    ["get_client_summary", {}],
    ["get_client_summary", { client_id: "1" }],
    ["get_client_summary", { client_id: 99 }],
    ["get_client_summary", { client_id: 1, from: "2026-13-40" }],
    ["get_client_summary", { client_id: 1, from: "2026-12-10", to: "2026-12-01" }],
    ["list_clients", { x: 1 }],
    ["list_tasks", { status: "nope" }],
    ["list_tasks", { limit: 51 }],
    ["list_tasks", { limit: 0 }],
    ["list_tasks", { client_id: -1 }],
    ["create_task", { client_id: 1 }],
    ["create_task", { client_id: 1, title: "   " }],
    ["create_task", { client_id: 1, title: "x".repeat(191) }],
    ["create_task", { client_id: 1, title: "ok", due_date: "tomorrow" }],
    ["create_task", { client_id: 99, title: "ok" }],
    ["create_task", { client_id: 1, title: "ok", status: "done" }],
    ["list_alerts", { limit: 500 }],
  ] as const) {
    assert.equal((await tool(name, args)).isError, true, `${name} ${JSON.stringify(args)}`);
  }
});

test("create_task is the one write: marked as AI, todo, no owner", async () => {
  const { tool, db } = await setup2();
  const made = JSON.parse((await tool("create_task", { client_id: 2, title: "  Call the client ", due_date: "2026-12-20" })).content[0].text).created;
  assert.equal(made.title, "[AI] Call the client");
  assert.equal(made.status, "todo");
  assert.equal(made.due_date, "2026-12-20");
  const again = JSON.parse((await tool("create_task", { client_id: 2, title: "[AI] Plain" })).content[0].text).created;
  assert.equal(again.title, "[AI] Plain");
  const row: any = await db.prepare("SELECT assignee, owner_user_id FROM tasks WHERE id=?").bind(made.id).first();
  assert.equal(row.assignee, null);
  assert.equal(row.owner_user_id, null);
  const listed = JSON.parse((await tool("list_tasks", { client_id: 2, status: "todo" })).content[0].text).tasks;
  assert.equal(listed.length, 2);
  assert.equal(listed[0].client_name, "Beta");
  assert.equal(JSON.parse((await tool("list_tasks", { client_id: 1 })).content[0].text).tasks.length, 0);
  assert.equal(JSON.parse((await tool("list_tasks", { limit: 1 })).content[0].text).tasks.length, 1);
});

test("list_alerts shows open alerts only, and lists are capped at 50", async () => {
  const { tool, db } = await setup2();
  const open = JSON.parse((await tool("list_alerts")).content[0].text).alerts;
  assert.equal(open.length, 1);
  assert.equal(open[0].client_name, "Alpha");
  assert.equal(open[0].severity, "critical");
  assert.equal(JSON.parse((await tool("list_alerts", { client_id: 2 })).content[0].text).alerts.length, 0);
  for (let i = 0; i < 60; i++) await db.prepare("INSERT INTO tasks (client_id,title) VALUES (1,?)").bind(`t${i}`).run();
  assert.equal(JSON.parse((await tool("list_tasks", { limit: 50 })).content[0].text).tasks.length, 50);
  assert.equal(JSON.parse((await tool("list_tasks")).content[0].text).tasks.length, 20);
});

test("no secret-like field leaks from any platform tool", async () => {
  const { tool } = await setup2();
  await tool("create_task", { client_id: 1, title: "leak check" });
  const all = [
    await tool("list_clients"),
    await tool("get_client_summary", { client_id: 1, from: "2026-12-01", to: "2026-12-10" }),
    await tool("list_tasks"),
    await tool("list_alerts"),
  ].map((r) => r.content[0].text).join("\n");
  assert.doesNotMatch(all, /token|secret|encrypted|password|cipher|SECRET-TOKEN-VALUE|buyer|phone|email|match_key/i);
});

async function setup2() {
  const env = await setup();
  const db: any = env.DB;
  await db.prepare("INSERT INTO ad_accounts (id,client_id,meta_account_id,account_name) VALUES (1,1,'act_1','Alpha main')").run();
  await db.prepare("INSERT INTO insights_daily (ad_account_id,level,entity_id,date,spend,leads) VALUES (1,'campaign','c1','2026-12-05',1000000,7)").run();
  await db.prepare("INSERT INTO sales (client_id,sale_key,sale_date,value) VALUES (1,'k1','2026-12-04',1000000),(1,'k2','2026-12-06',2000000)").run();
  await db.prepare("INSERT INTO alerts (ad_account_id,type,severity,message) VALUES (1,'sync_failure','critical','Sync broke'),(1,'creative_fatigue','warning','Old')").run();
  await db.prepare("UPDATE alerts SET acknowledged=1 WHERE message='Old'").run();
  return { ...env, db };
}
