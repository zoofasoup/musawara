// More than one Meta token (migration 0044): Owners add labelled tokens, point an ad account at one, and an account's Meta calls
// use its own token; accounts with none keep the shared default. A token that accounts still use cannot be deleted.
import test from "node:test";
import assert from "node:assert/strict";
import { sessionCookie } from "../testkit/session.ts";
import { makeDb } from "../testkit/d1.ts";
import { app } from "../index.ts";
import { envForToken, metaGet } from "../lib/meta.ts";
import { encryptString } from "../lib/secretbox.ts";

const HOST = "https://app.musawara.id";

async function setup() {
  const DB = makeDb();
  await DB.prepare("INSERT INTO clients (id,name,slug) VALUES (1,'A','a')").run();
  await DB.prepare("INSERT INTO users (id,email,password_hash,name,role,staff_role) VALUES (1,'o@x.test','h','O','admin','owner')").run();
  await DB.prepare("INSERT INTO ad_accounts (id,client_id,meta_account_id) VALUES (1,1,'act_1'),(2,1,'act_2')").run();
  const env: any = { DB, JWT_SECRET: "test-secret" };
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
    app.request(HOST + path, { method, headers: { "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) }, env);
  return { env, DB, call, owner: { cookie: await sessionCookie(env, 1, HOST) } };
}

const withFetch = async (run: (urls: string[]) => Promise<void>) => {
  const real = globalThis.fetch;
  const urls: string[] = [];
  globalThis.fetch = (async (u: any) => { urls.push(String(u)); return new Response(JSON.stringify({ id: "1", name: "Me" }), { status: 200 }); }) as any;
  try { await run(urls); } finally { globalThis.fetch = real; }
};

test("an Owner adds a labelled token, assigns it to an account, and cannot delete it while it is in use", async () => {
  const { call, owner } = await setup();
  await withFetch(async () => {
    const made: any = await (await call("POST", "/api/admin/meta-tokens", { label: "BM Klien X", token: "tok-x" }, owner)).json();
    assert.equal(made.saved, true);
    assert.equal((await call("PUT", "/api/admin/account-token/1", { token_id: made.id }, owner)).status, 200);
    let list: any = await (await call("GET", "/api/admin/meta-tokens", undefined, owner)).json();
    assert.equal(list.tokens[0].label, "BM Klien X");
    assert.equal(list.tokens[0].account_count, 1);
    assert.equal((await call("DELETE", `/api/admin/meta-tokens/${made.id}`, undefined, owner)).status, 409);
    await call("PUT", "/api/admin/account-token/1", { token_id: null }, owner);
    assert.equal((await call("DELETE", `/api/admin/meta-tokens/${made.id}`, undefined, owner)).status, 200);
    list = await (await call("GET", "/api/admin/meta-tokens", undefined, owner)).json();
    assert.equal(list.tokens.length, 0);
  });
});

test("an account's own token is used for its calls, the default for the others", async () => {
  const { env, DB } = await setup();
  const own = await DB.prepare("INSERT INTO meta_tokens (label, token_enc) VALUES ('X', ?) RETURNING id").bind(await encryptString("test-secret", "own-token")).first<{ id: number }>();
  const shared = { ...env, META_ACCESS_TOKEN: "default-token" };
  await withFetch(async (urls) => {
    await metaGet(await envForToken(shared, own!.id), "me", {}, 0);
    await metaGet(await envForToken(shared, null), "me", {}, 0);
    assert.match(urls[0], /access_token=own-token/);
    assert.match(urls[1], /access_token=default-token/);
  });
});

test("a token that does not exist is refused, and the list is for Owners only", async () => {
  const { call, owner } = await setup();
  assert.equal((await call("PUT", "/api/admin/account-token/1", { token_id: 99 }, owner)).status, 400);
  assert.equal((await call("GET", "/api/admin/meta-tokens")).status, 401);
});
