import test from "node:test";
import assert from "node:assert/strict";
import { makeDb } from "../testkit/d1.ts";
import { FakeSender, parseAutomation, processEvent, runAutomation, MAX_ASKS, type AutoEvent, type Step } from "./automation.ts";

const T0 = new Date("2026-12-16T03:00:00Z");
const hours = (h: number) => new Date(T0.getTime() + h * 3600_000);

async function seed(steps: Step[], opts: { id?: number; trigger?: string; keywords?: string[]; limit?: number } = {}) {
  const DB = makeDb();
  await DB.prepare("INSERT INTO clients (id,name,slug) VALUES (1,'A','a')").run();
  await DB.prepare("INSERT INTO channels (client_id,platform,external_id,page_id) VALUES (1,'instagram','IG1','P1')").run();
  await addAuto(DB, opts.id ?? 1, opts.trigger ?? "comment_keyword", opts.keywords ?? ["info"], steps, opts.limit ?? 50);
  return { DB, env: { DB } as any, s: new FakeSender() };
}
const addAuto = (DB: D1Database, id: number, trigger: string, keywords: string[], steps: Step[], limit = 50) =>
  DB.prepare("INSERT INTO automations (id,client_id,name,channel,trigger_type,trigger_json,action_json,enabled,daily_limit) VALUES (?,?,?,?,?,?,?,1,?)")
    .bind(id, 1, "n", "instagram", trigger, JSON.stringify({ keywords, match: "contains" }), JSON.stringify({ steps }), limit).run();

const comment = (o: Partial<AutoEvent> = {}): AutoEvent => ({ channel: "instagram", kind: "comment", account_id: "IG1", external_id: "c1", sender_ref: "U1", text: "info dong", media_id: "M1", comment_id: "c1", ...o });
const dm = (mid: string, from = "U1", text = "ok"): AutoEvent => ({ channel: "instagram", kind: "dm", account_id: "IG1", external_id: mid, sender_ref: from, text });
const three: Step[] = [{ type: "send_dm", text: "one" }, { type: "send_dm", text: "two" }, { type: "send_link", url: "https://x.test/p", text: "three" }];
const pending = async (DB: D1Database) => (await DB.prepare("SELECT * FROM automation_pending ORDER BY id").all<any>()).results;
const runs = async (DB: D1Database) => (await DB.prepare("SELECT external_event_id e, status, reason, continued FROM automation_runs ORDER BY id").all<any>()).results;

test("comment with 3 steps sends only the first (private reply) and waits", async () => {
  const { DB, env, s } = await seed(three);
  const r = await processEvent(env, s, comment(), T0);
  assert.deepEqual([r[0].status, r[0].reason], ["sent", "waiting_reply"]);
  assert.deepEqual(s.sent.map((m) => m.text), ["one"]);
  assert.deepEqual(s.sent[0].recipient, { commentId: "c1" });
  const p = await pending(DB);
  assert.equal(p.length, 1);
  assert.deepEqual([p[0].automation_id, p[0].sender_ref, p[0].next_step, p[0].page_id], [1, "U1", 1, "P1"]);
  assert.equal(p[0].expires_at, "2026-12-17 03:00:00");
  assert.ok(!JSON.stringify(p).includes("one"), "no message text stored");
});

test("their reply continues with steps 2 and 3 to their id, clears pending, counts as a sent run", async () => {
  const { DB, env, s } = await seed(three);
  await processEvent(env, s, comment(), T0);
  const r = await processEvent(env, s, dm("m1"), hours(1));
  assert.deepEqual([r.length, r[0].status, r[0].reason], [1, "sent", "continued"]);
  assert.deepEqual(s.sent.map((m) => m.text), ["one", "two", "three\nhttps://x.test/p"]);
  assert.deepEqual(s.sent[1].recipient, { userId: "U1" });
  assert.deepEqual(s.sent[2].recipient, { userId: "U1" });
  assert.equal((await pending(DB)).length, 0);
  assert.deepEqual((await runs(DB)).map((x) => [x.e, x.status, x.continued]), [["c1", "sent", 0], ["m1", "sent", 1]]);
  // a second DM later does nothing
  assert.deepEqual(await processEvent(env, s, dm("m2"), hours(2)), []);
  assert.equal(s.sent.length, 3);
});

test("the continuation counts in the daily limit", async () => {
  const { DB, env, s } = await seed(three, { limit: 2 });
  await processEvent(env, s, comment(), T0);
  await processEvent(env, s, dm("m1"), hours(1));
  assert.equal((await runs(DB)).filter((x) => x.status === "sent").length, 2);
  await processEvent(env, s, comment({ external_id: "c2", comment_id: "c2" }), hours(2));
  assert.equal((await runs(DB)).at(-1)!.reason, "daily_limit"); // limit 2 already reached
  assert.equal(s.sent.length, 3);
});

test("expired pending is ignored and cleaned", async () => {
  const { DB, env, s } = await seed(three);
  await processEvent(env, s, comment(), T0);
  const r = await processEvent(env, s, dm("m1"), hours(25));
  assert.deepEqual(r, []);
  assert.equal(s.sent.length, 1);
  assert.equal((await pending(DB)).length, 0, "expired row removed");
  // just inside the window still works
  const b = await seed(three);
  await processEvent(b.env, b.s, comment(), T0);
  assert.equal((await processEvent(b.env, b.s, dm("m1"), hours(23.9))).length, 1);
});

test("single-step and multi-step-without-comment flows store nothing", async () => {
  const one = await seed([{ type: "send_dm", text: "hi" }]);
  await processEvent(one.env, one.s, comment(), T0);
  assert.equal((await pending(one.DB)).length, 0);
  assert.equal((await runs(one.DB))[0].reason, null);
  // public reply + one DM: still one DM, no pending
  const pr = await seed([{ type: "public_reply", text: "sent!" }, { type: "send_dm", text: "hi" }]);
  await processEvent(pr.env, pr.s, comment(), T0);
  assert.equal((await pending(pr.DB)).length, 0);
  assert.deepEqual(pr.s.sent.map((m) => m.kind), ["public_reply", "dm"]);
  // a DM-triggered flow sends everything now (the window is already open)
  const d = await seed(three, { trigger: "dm_keyword", keywords: ["hi"] });
  await processEvent(d.env, d.s, dm("m1", "U1", "hi"), T0);
  assert.equal(d.s.sent.length, 3);
  assert.equal((await pending(d.DB)).length, 0);
});

test("duplicate delivery of the comment or of the reply does nothing", async () => {
  const { DB, env, s } = await seed(three);
  await processEvent(env, s, comment(), T0);
  const again = await processEvent(env, s, comment(), T0);
  assert.equal(again[0].duplicate, true);
  assert.equal(s.sent.length, 1);
  await processEvent(env, s, dm("m1"), hours(1));
  const dup = await processEvent(env, s, dm("m1"), hours(1));
  assert.equal(s.sent.length, 3);
  assert.ok(dup.every((x) => x.duplicate));
  assert.equal((await runs(DB)).length, 2);
});

test("other senders are unaffected, and a new comment from the same person replaces the pending row", async () => {
  const { DB, env, s } = await seed(three);
  await processEvent(env, s, comment(), T0);
  assert.deepEqual(await processEvent(env, s, dm("mX", "U2"), hours(1)), []);
  assert.equal((await pending(DB)).length, 1);
  assert.equal(s.sent.length, 1);
  await processEvent(env, s, comment({ external_id: "c2", comment_id: "c2" }), hours(2));
  const p = await pending(DB);
  assert.equal(p.length, 1);
  assert.equal(p[0].expires_at, "2026-12-17 05:00:00");
  await processEvent(env, s, comment({ external_id: "c3", comment_id: "c3", sender_ref: "U2" }), hours(2));
  assert.equal((await pending(DB)).length, 2);
  // U2 replying only continues U2's flow
  await processEvent(env, s, dm("mY", "U2"), hours(3));
  assert.deepEqual((await pending(DB)).map((x) => x.sender_ref), ["U1"]);
  assert.equal(s.sent.filter((m) => m.recipient.userId === "U1").length, 0);
});

test("ask_follow: waits, continues once they follow, repeats the ask once, then gives up (cap 2)", async () => {
  const steps: Step[] = [{ type: "ask_follow", text: "follow us" }, { type: "send_dm", text: "secret" }];
  const { DB, env, s } = await seed(steps);
  s.follows = false;
  const r = await processEvent(env, s, comment(), T0);
  assert.deepEqual([r[0].status, r[0].reason], ["sent", "awaiting_follow"]);
  assert.deepEqual(s.sent.map((m) => m.text), ["follow us"]);
  assert.deepEqual([(await pending(DB))[0].next_step, (await pending(DB))[0].asks], [0, 1]);
  // still not following: the ask repeats once
  const r2 = await processEvent(env, s, dm("m1"), hours(1));
  assert.deepEqual([r2[0].status, r2[0].reason], ["sent", "awaiting_follow"]);
  assert.deepEqual(s.sent.map((m) => m.text), ["follow us", "follow us"]);
  assert.deepEqual(s.sent[1].recipient, { userId: "U1" });
  assert.equal((await pending(DB))[0].asks, MAX_ASKS);
  // third time: no more asks, flow ends, nothing left pending
  const r3 = await processEvent(env, s, dm("m2"), hours(2));
  assert.deepEqual([r3[0].status, r3[0].reason], ["skipped", "follow_declined"]);
  assert.equal(s.sent.length, 2);
  assert.equal((await pending(DB)).length, 0);
  assert.deepEqual(await processEvent(env, s, dm("m3"), hours(3)), []);
});

test("ask_follow: following by the time they reply sends the rest", async () => {
  const steps: Step[] = [{ type: "ask_follow", text: "follow us" }, { type: "send_dm", text: "secret" }, { type: "send_dm", text: "bonus" }];
  const { DB, env, s } = await seed(steps);
  s.follows = false;
  await processEvent(env, s, comment(), T0);
  s.follows = true;
  const r = await processEvent(env, s, dm("m1"), hours(1));
  assert.equal(r[0].status, "sent");
  assert.deepEqual(s.sent.map((m) => m.text), ["follow us", "secret", "bonus"]);
  assert.equal((await pending(DB)).length, 0);
});

test("ask_follow already satisfied at comment time: first DM is the private reply, then it waits for the rest", async () => {
  const steps: Step[] = [{ type: "ask_follow", text: "follow us" }, { type: "send_dm", text: "secret" }, { type: "send_dm", text: "bonus" }];
  const { DB, env, s } = await seed(steps);
  s.follows = true;
  const r = await processEvent(env, s, comment(), T0);
  assert.deepEqual([r[0].reason, s.sent.map((m) => m.text)], ["waiting_reply", ["secret"]]);
  assert.deepEqual(s.sent[0].recipient, { commentId: "c1" });
  assert.equal((await pending(DB))[0].next_step, 2);
});

test("ask_follow as the last step stores no pending", async () => {
  const { DB, env, s } = await seed([{ type: "send_dm", text: "hi" }, { type: "ask_follow", text: "follow us" }]);
  s.follows = false;
  const r = await processEvent(env, s, comment(), T0);
  assert.equal(r[0].reason, "waiting_reply"); // the private reply was spent on "hi"; the ask waits for their reply
  assert.equal((await pending(DB)).length, 1);
  const last = await seed([{ type: "ask_follow", text: "follow us" }]);
  last.s.follows = false;
  assert.equal((await processEvent(last.env, last.s, comment(), T0))[0].reason, "awaiting_follow");
  assert.equal((await pending(last.DB)).length, 0);
});

test("a DM that continues a flow does not start keyword-less flows, but a matching dm_keyword automation still fires", async () => {
  const { DB, env, s } = await seed(three);
  await addAuto(DB, 2, "new_follower_ask", [], [{ type: "send_dm", text: "welcome" }]);
  await addAuto(DB, 3, "dm_keyword", ["ok"], [{ type: "send_dm", text: "kw" }]);
  await addAuto(DB, 4, "dm_keyword", ["zzz"], [{ type: "send_dm", text: "nope" }]);
  await processEvent(env, s, comment(), T0);
  const r = await processEvent(env, s, dm("m1", "U1", "ok"), hours(1));
  assert.deepEqual(s.sent.map((m) => m.text), ["one", "two", "three\nhttps://x.test/p", "kw"]);
  assert.equal(r.length, 2);
  // redelivery of that DM stays silent too (no welcome from the keyword-less automation)
  const dup = await processEvent(env, s, dm("m1", "U1", "ok"), hours(1));
  assert.ok(dup.every((x) => x.duplicate));
  assert.equal(s.sent.length, 4);
  // an ordinary DM from someone with no pending flow still starts the keyword-less one
  await processEvent(env, s, dm("m9", "U7", "hello"), hours(2));
  assert.equal(s.sent.at(-1)!.text, "welcome");
});

test("a failed continuation clears pending and does not loop", async () => {
  const { DB, env, s } = await seed(three);
  await processEvent(env, s, comment(), T0);
  s.failWith = "meta_10";
  const r = await processEvent(env, s, dm("m1"), hours(1));
  assert.deepEqual([r[0].status, r[0].reason], ["failed", "meta_10"]);
  assert.equal((await pending(DB)).length, 0);
});

test("a failed first send stores no pending; runAutomation direct call works the same", async () => {
  const { DB, s } = await seed(three);
  s.failWith = "meta_190";
  const a = parseAutomation((await DB.prepare("SELECT * FROM automations WHERE id=1").first<any>()));
  assert.equal((await runAutomation(DB, s, a, comment(), "P1", T0)).status, "failed");
  assert.equal((await pending(DB)).length, 0);
});
