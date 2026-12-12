// Gross margin per client (migration 0038): Owners set it in Settings, the Ringkasan shows profit after ads with it,
// and share-link visitors never see it.
import test from "node:test";
import assert from "node:assert/strict";
import { sessionCookie } from "../testkit/session.ts";
import { makeDb } from "../testkit/d1.ts";
import { app } from "../index.ts";

const HOST = "https://app.musawara.id";

async function setup() {
  const DB = makeDb();
  await DB.prepare("INSERT INTO clients (id,name,slug,share_token,share_enabled) VALUES (1,'A','a','tok',1)").run();
  await DB.prepare("INSERT INTO users (id,email,password_hash,name,role,staff_role) VALUES (1,'o@x.test','h','O','admin','owner')").run();
  const env: any = { DB, JWT_SECRET: "test-secret" };
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
    app.request(HOST + path, { method, headers: { "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) }, env);
  const owner = { cookie: await sessionCookie(env, 1, HOST) };
  return { call, owner };
}

test("an Owner sets, keeps and clears a client's margin; the client's page reads it", async () => {
  const { call, owner } = await setup();
  assert.equal((await call("PUT", "/api/admin/clients/1", { margin_pct: 32.5 }, owner)).status, 200);
  let meta: any = await (await call("GET", "/api/clients/1/meta", undefined, owner)).json();
  assert.equal(meta.client.margin_pct, 32.5);
  // a save that does not mention it leaves it alone
  assert.equal((await call("PUT", "/api/admin/clients/1", { target_cpa: 100000 }, owner)).status, 200);
  meta = await (await call("GET", "/api/clients/1/meta", undefined, owner)).json();
  assert.equal(meta.client.margin_pct, 32.5);
  assert.equal((await call("PUT", "/api/admin/clients/1", { margin_pct: null }, owner)).status, 200);
  meta = await (await call("GET", "/api/clients/1/meta", undefined, owner)).json();
  assert.equal(meta.client.margin_pct, null);
});

test("a margin of 0, 100 or more, or text is refused", async () => {
  const { call, owner } = await setup();
  for (const bad of [0, 100, 250, -5, "30"]) {
    assert.equal((await call("PUT", "/api/admin/clients/1", { margin_pct: bad }, owner)).status, 400, String(bad));
  }
});

test("a share-link visitor does not get the margin", async () => {
  const { call, owner } = await setup();
  await call("PUT", "/api/admin/clients/1", { margin_pct: 40 }, owner);
  const res = await call("GET", "/api/clients/1/meta", undefined, { "X-Share-Token": "tok" });
  assert.equal(res.status, 200);
  assert.equal(((await res.json()) as any).client.margin_pct, null);
});
