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
  return { send, tool };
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
  assert.deepEqual(list.result.tools.map((t: any) => t.name), ["list_brands", "get_brand", "search_brands"]);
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
