import test from "node:test";
import assert from "node:assert/strict";
import { makeDb } from "../testkit/d1.ts";
import {
  FakeSender, dayStartUtc, limitReached, matchTrigger, parseAutomation, parseMetaWebhook, planActions, processEvent, runAutomation,
  validateActions, validateTrigger, metaSender, type Automation, type AutoEvent,
} from "./automation.ts";

const auto = (o: Partial<Automation> = {}): Automation => ({
  id: 1, client_id: 1, name: "a", channel: "instagram", trigger_type: "comment_keyword",
  trigger: { keywords: ["info"], match: "contains" }, actions: { steps: [{ type: "send_dm", text: "hi" }] }, enabled: true, daily_limit: 5, ...o,
});
const ev = (o: Partial<AutoEvent> = {}): AutoEvent => ({ channel: "instagram", kind: "comment", account_id: "IG1", external_id: "c1", sender_ref: "U1", text: "Mau INFO dong!", media_id: "M1", comment_id: "c1", ...o });

test("matchTrigger: contains, exact, punctuation and case", () => {
  assert.equal(matchTrigger(ev(), auto()), true);
  assert.equal(matchTrigger(ev({ text: "nothing" }), auto()), false);
  assert.equal(matchTrigger(ev({ text: "Info!" }), auto({ trigger: { keywords: ["info"], match: "exact" } })), true);
  assert.equal(matchTrigger(ev({ text: "info please" }), auto({ trigger: { keywords: ["info"], match: "exact" } })), false);
});
test("matchTrigger: media filter, disabled, channel, kind, self, empty text", () => {
  assert.equal(matchTrigger(ev(), auto({ trigger: { keywords: ["info"], match: "contains", media_ids: ["M2"] } })), false);
  assert.equal(matchTrigger(ev(), auto({ trigger: { keywords: ["info"], match: "contains", media_ids: ["M1"] } })), true);
  assert.equal(matchTrigger(ev(), auto({ enabled: false })), false);
  assert.equal(matchTrigger(ev({ channel: "facebook" }), auto()), false);
  assert.equal(matchTrigger(ev({ kind: "dm" }), auto()), false);
  assert.equal(matchTrigger(ev({ sender_ref: "IG1" }), auto()), false);
  assert.equal(matchTrigger(ev({ text: undefined }), auto()), false);
});
test("matchTrigger: story triggers need no keywords; dm_keyword does", () => {
  const story = auto({ trigger_type: "story_mention", trigger: { keywords: [], match: "contains" } });
  assert.equal(matchTrigger(ev({ kind: "story_mention", text: undefined }), story), true);
  assert.equal(matchTrigger(ev({ kind: "dm" }), auto({ trigger_type: "dm_keyword", trigger: { keywords: [], match: "contains" } })), false);
  assert.equal(matchTrigger(ev({ kind: "dm" }), auto({ trigger_type: "new_follower_ask", trigger: { keywords: [], match: "contains" } })), true);
});

test("planActions: first DM in a comment is a private reply, later ones go to the person; public reply needs a comment", () => {
  const a = auto({ actions: { steps: [{ type: "public_reply", text: "sent!" }, { type: "send_dm", text: "one" }, { type: "send_link", url: "https://x.test/a", text: "see" }, { type: "ask_follow", text: "follow" }] } });
  const p = planActions(a, ev());
  assert.deepEqual(p.map((x) => x.kind), ["public_reply", "dm", "dm", "gate"]);
  assert.deepEqual((p[1] as any).recipient, { commentId: "c1" });
  assert.deepEqual((p[2] as any).recipient, { userId: "U1" });
  assert.equal((p[2] as any).text, "see\nhttps://x.test/a");
  const dm = planActions(a, ev({ kind: "dm", comment_id: undefined }));
  assert.deepEqual(dm.map((x) => x.kind), ["dm", "dm", "gate"]);
  assert.deepEqual((dm[0] as any).recipient, { userId: "U1" });
});

test("daily limit and Jakarta day start", () => {
  assert.equal(limitReached(4, 5), false);
  assert.equal(limitReached(5, 5), true);
  assert.equal(dayStartUtc(new Date("2026-12-16T03:00:00Z")), "2026-12-15 17:00:00"); // 10:00 WIB
  assert.equal(dayStartUtc(new Date("2026-12-16T18:00:00Z")), "2026-12-16 17:00:00"); // 01:00 WIB next day
});

test("validators", () => {
  assert.equal(validateTrigger("comment_keyword", { keywords: [] }).ok, false);
  assert.equal(validateTrigger("story_mention", {}).ok, true);
  assert.equal(validateTrigger("comment_keyword", { keywords: ["a"], match: "x" }).ok, false);
  assert.equal(validateActions("instagram", "comment_keyword", { steps: [] }).ok, false);
  assert.equal(validateActions("instagram", "comment_keyword", { steps: [{ type: "send_link", url: "http://x.test" }] }).ok, false);
  assert.equal(validateActions("instagram", "story_mention", { steps: [{ type: "public_reply", text: "x" }] }).ok, false);
  assert.equal(validateActions("facebook", "comment_keyword", { steps: [{ type: "ask_follow", text: "x" }] }).ok, false);
  assert.equal(validateActions("instagram", "comment_keyword", { steps: [{ type: "send_dm", text: "x" }, { type: "public_reply", text: "y" }] }).ok, true);
});

test("parseAutomation survives broken JSON", () => {
  const a = parseAutomation({ id: 1, client_id: 1, name: "n", channel: "instagram", trigger_type: "comment_keyword", trigger_json: "{oops", action_json: "null", enabled: 1, daily_limit: 3 });
  assert.deepEqual(a.trigger.keywords, []);
  assert.equal(matchTrigger(ev(), a), false);
});

test("parseMetaWebhook: IG comment, live comment, story mention, story reply, dm, FB comment; echoes and self are dropped", () => {
  const events = parseMetaWebhook({
    object: "instagram",
    entry: [{ id: "IG1",
      changes: [
        { field: "comments", value: { id: "c1", text: "info", from: { id: "U1", username: "x" }, media: { id: "M1" } } },
        { field: "comments", value: { id: "c2", text: "own", from: { id: "IG1" }, media: { id: "M1" } } },
        { field: "live_comments", value: { id: "l1", text: "hi", from: { id: "U2" }, media: { id: "L1" } } },
        { field: "mentions", value: { comment_id: "z", media_id: "m" } },
      ],
      messaging: [
        { sender: { id: "U3" }, message: { mid: "m1", attachments: [{ type: "story_mention", payload: { url: "u" } }] } },
        { sender: { id: "U4" }, message: { mid: "m2", text: "reply", reply_to: { story: { id: "S1" } } } },
        { sender: { id: "U5" }, message: { mid: "m3", text: "hello" } },
        { sender: { id: "IG1" }, message: { mid: "m4", text: "echo", is_echo: true } },
      ] }],
  });
  assert.deepEqual(events.map((e) => [e.kind, e.external_id, e.sender_ref]), [["comment", "c1", "U1"], ["live_comment", "l1", "U2"], ["story_mention", "m1", "U3"], ["story_reply", "m2", "U4"], ["dm", "m3", "U5"]]);
  assert.equal(events[3].media_id, "S1");
  const fb = parseMetaWebhook({ object: "page", entry: [{ id: "P1", changes: [{ field: "feed", value: { item: "comment", verb: "add", comment_id: "p_c", post_id: "p", message: "info", from: { id: "F1" } } }, { field: "feed", value: { item: "like", verb: "add" } }] }] });
  assert.deepEqual(fb.map((e) => [e.channel, e.kind, e.account_id]), [["facebook", "comment", "P1"]]);
  assert.deepEqual(parseMetaWebhook({ object: "user", entry: [] }), []);
  assert.deepEqual(parseMetaWebhook(null), []);
});

async function seed() {
  const DB = makeDb();
  await DB.prepare("INSERT INTO clients (id,name,slug) VALUES (1,'A','a'),(2,'B','b')").run();
  await DB.prepare("INSERT INTO channels (client_id,platform,external_id,page_id) VALUES (1,'instagram','IG1','P1')").run();
  const mk = (id: number, client: number, extra = "") => DB.prepare(
    `INSERT INTO automations (id,client_id,name,channel,trigger_type,trigger_json,action_json,enabled,daily_limit) VALUES (?,?,?,?,?,?,?,1,2)`
  ).bind(id, client, "n", "instagram", "comment_keyword", JSON.stringify({ keywords: ["info"], match: "contains" }), JSON.stringify({ steps: [{ type: "send_dm", text: "hi" }] })).run();
  await mk(1, 1); await mk(2, 2);
  return DB;
}

test("runAutomation: sends once, dedupes the same event, enforces the daily limit", async () => {
  const DB = await seed();
  const s = new FakeSender();
  const a = auto({ daily_limit: 2 });
  const r1 = await runAutomation(DB, s, a, ev(), "P1");
  assert.deepEqual([r1.status, r1.duplicate], ["sent", false]);
  const again = await runAutomation(DB, s, a, ev(), "P1");
  assert.equal(again.duplicate, true);
  assert.equal(s.sent.length, 1);
  assert.equal(s.sent[0].pageId, "P1");
  await runAutomation(DB, s, a, ev({ external_id: "c2" }), "P1");
  const third = await runAutomation(DB, s, a, ev({ external_id: "c3" }), "P1");
  assert.deepEqual([third.status, third.reason], ["skipped", "daily_limit"]);
  assert.equal(s.sent.length, 2);
  const rows = (await DB.prepare("SELECT status, reason FROM automation_runs ORDER BY id").all<any>()).results;
  assert.deepEqual(rows.map((r) => r.status), ["sent", "sent", "skipped"]);
});

test("runAutomation: no_permission is skipped, other failures are failed, ask_follow gates", async () => {
  const DB = await seed();
  const s = new FakeSender();
  s.failWith = "no_permission";
  assert.deepEqual(await runAutomation(DB, s, auto(), ev({ external_id: "a" }), "P1"), { status: "skipped", reason: "no_permission", duplicate: false });
  s.failWith = "meta_190";
  assert.deepEqual(await runAutomation(DB, s, auto(), ev({ external_id: "b" }), "P1"), { status: "failed", reason: "meta_190", duplicate: false });
  s.failWith = null;
  const gated = auto({ actions: { steps: [{ type: "ask_follow", text: "follow first" }, { type: "send_dm", text: "secret" }] } });
  s.follows = false;
  assert.equal((await runAutomation(DB, s, gated, ev({ external_id: "c" }), "P1")).reason, "awaiting_follow");
  assert.deepEqual(s.sent.map((m) => m.text), ["follow first"]);
  s.follows = true;
  assert.equal((await runAutomation(DB, s, gated, ev({ external_id: "d" }), "P1")).status, "sent");
  assert.deepEqual(s.sent.map((m) => m.text), ["follow first", "secret"]);
});

test("processEvent: finds the client by connected account, only its automations, and survives bad events", async () => {
  const DB = await seed();
  const s = new FakeSender();
  const env: any = { DB };
  const res = await processEvent(env, s, ev());
  assert.equal(res.length, 1);
  assert.equal((await DB.prepare("SELECT automation_id FROM automation_runs").all<any>()).results[0].automation_id, 1);
  assert.deepEqual(await processEvent(env, s, ev({ account_id: "UNKNOWN", external_id: "z" })), []);
  // organic account fallback
  await DB.prepare("INSERT INTO organic_accounts (client_id, ig_user_id) VALUES (2,'IG2')").run();
  assert.equal((await processEvent(env, s, ev({ account_id: "IG2", external_id: "y" }))).length, 1);
  assert.deepEqual(await processEvent({ DB: null } as any, s, ev()), []);
});

test("metaSender without a token or permission sends nothing", async () => {
  const real = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => { calls++; return new Response("{}"); }) as any;
  try {
    const DB = makeDb();
    const sender = metaSender({ DB, JWT_SECRET: "x" } as any);
    const r = await sender.send({ channel: "instagram", accountId: "IG1", pageId: "P1", kind: "dm", text: "hi", recipient: { userId: "U" } });
    assert.deepEqual(r, { ok: false, reason: "no_permission" });
    assert.equal(await sender.isFollowing({ channel: "instagram", accountId: "IG1", pageId: "P1", userId: "U" }), null);
    assert.equal(calls, 0);
  } finally { globalThis.fetch = real; }
});

test("metaSender with a token but without the permission also sends nothing", async () => {
  const real = globalThis.fetch;
  const urls: string[] = [];
  globalThis.fetch = (async (u: any) => { urls.push(String(u)); return new Response(JSON.stringify({ data: [{ permission: "pages_show_list", status: "granted" }] })); }) as any;
  try {
    const sender = metaSender({ DB: makeDb(), JWT_SECRET: "x", META_ACCESS_TOKEN: "t" } as any);
    const r = await sender.send({ channel: "instagram", accountId: "IG1", pageId: "P1", kind: "dm", text: "hi", recipient: { userId: "U" } });
    assert.deepEqual(r, { ok: false, reason: "no_permission" });
    assert.ok(urls.every((u) => u.includes("me/permissions")), "only the permission check was called");
  } finally { globalThis.fetch = real; }
});

test("runAutomation: a multi-step comment flow sends the private reply only and stores a pending row without text", async () => {
  const DB = await seed();
  const s = new FakeSender();
  const a = auto({ actions: { steps: [{ type: "send_dm", text: "SECRET-ONE" }, { type: "send_dm", text: "SECRET-TWO" }] } });
  const r = await runAutomation(DB, s, a, ev(), "P1", new Date("2026-12-16T03:00:00Z"));
  assert.deepEqual([r.status, r.reason], ["sent", "waiting_reply"]);
  assert.deepEqual(s.sent.map((m) => m.text), ["SECRET-ONE"]);
  const rows = (await DB.prepare("SELECT * FROM automation_pending").all<any>()).results;
  assert.equal(rows.length, 1);
  assert.ok(!JSON.stringify(rows).includes("SECRET"));
  assert.equal((await DB.prepare("SELECT COUNT(*) n FROM automation_pending").first<any>()).n, 1);
  const single = await runAutomation(DB, s, auto({ id: 2, actions: { steps: [{ type: "send_dm", text: "x" }] } }), ev({ external_id: "z" }), "P1");
  assert.equal(single.reason, null);
});
