import test from "node:test";
import assert from "node:assert/strict";
import {
  RECIPES, blankStep, buildPreview, draftFromAutomation, draftFromRecipe, draftToPayload, moveStep, noRunEverSent, reasonText, runTone, splitList,
  errorField, stepsAllowed, stepsSummary, triggerSummary, validateDraft, CHANNEL_TRIGGERS, TRIGGER_NAME, type Automation,
} from "./automationUi.ts";
import { CHANNEL_TRIGGERS as SERVER_TRIGGERS, validateActions, validateShape, validateTrigger } from "../../worker/lib/automation.ts";

test("every recipe passes the Worker's own validators, on every channel it can run on", () => {
  for (const r of RECIPES) {
    for (const channel of ["instagram", "facebook", "whatsapp"] as const) {
      const d = draftFromRecipe(r, channel);
      const p = draftToPayload(d);
      const shape = validateShape(p.channel, p.trigger_type);
      if (!SERVER_TRIGGERS[channel].includes(r.trigger_type)) { assert.equal(shape.ok, false, `${r.id} on ${channel}`); continue; }
      assert.equal(shape.ok, true, `${r.id} on ${channel}`);
      assert.equal(validateTrigger(r.trigger_type, p.trigger).ok, true, `${r.id} trigger`);
      const steps = validateActions(channel, r.trigger_type, p.actions);
      // only the Instagram-only follow request may be refused elsewhere, and the form must say so first
      assert.equal(steps.ok, validateDraft(d).ok, `${r.id} on ${channel}: form and server agree`);
    }
  }
});

test("the channel table is the same one the Worker uses", () => {
  assert.deepEqual(CHANNEL_TRIGGERS, SERVER_TRIGGERS);
});

test("a recipe starts valid and off, with its own name", () => {
  for (const r of RECIPES) {
    const d = draftFromRecipe(r);
    assert.equal(d.enabled, false);
    assert.equal(d.name, r.name);
    assert.equal(validateDraft(d).ok, true, r.id);
  }
});

test("splitList trims, drops blanks and repeats", () => {
  assert.deepEqual(splitList(" info, harga\nInfo , ,harga\n\n  promo "), ["info", "harga", "Info", "promo"]);
  assert.deepEqual(splitList(""), []);
});

test("moveStep swaps neighbours and ignores moves off either end", () => {
  assert.deepEqual(moveStep([1, 2, 3], 1, -1), [2, 1, 3]);
  assert.deepEqual(moveStep([1, 2, 3], 1, 1), [1, 3, 2]);
  const l = [1, 2, 3];
  assert.equal(moveStep(l, 0, -1), l);
  assert.equal(moveStep(l, 2, 1), l);
});

test("validation: keywords, link, limit, step count, name", () => {
  const base = draftFromRecipe(RECIPES[0]);
  assert.equal(validateDraft({ ...base, name: "  " }).name, "Give the automation a name.");
  assert.equal(validateDraft({ ...base, keywords: " , " }).keywords, "Add at least one keyword.");
  assert.equal(validateDraft({ ...base, keywords: "x".repeat(61) }).keywords, "Each keyword is up to 60 characters.");
  assert.ok(validateDraft({ ...base, daily_limit: "0" }).limit);
  assert.ok(validateDraft({ ...base, daily_limit: "1001" }).limit);
  assert.ok(validateDraft({ ...base, daily_limit: "2.5" }).limit);
  assert.ok(validateDraft({ ...base, daily_limit: "" }).limit);
  assert.equal(validateDraft({ ...base, daily_limit: "1000" }).ok, true);
  assert.equal(validateDraft({ ...base, steps: [] }).steps, "Add at least one step.");
  assert.equal(validateDraft({ ...base, steps: Array.from({ length: 7 }, () => ({ ...blankStep(), text: "hi" })) }).steps, "Use at most 6 steps.");
  const link = { ...blankStep("send_link"), url: "http://shop.example" };
  const e = validateDraft({ ...base, steps: [link] });
  assert.equal(e.step[link.key].url, "A link must be a full https address, like https://example.com");
  assert.equal(validateDraft({ ...base, steps: [{ ...link, url: "https://shop.example/x" }] }).ok, true);
  const empty = blankStep();
  assert.equal(validateDraft({ ...base, steps: [empty] }).step[empty.key].text, "Write the message.");
  const long = { ...blankStep("public_reply"), text: "x".repeat(301) };
  assert.equal(validateDraft({ ...base, steps: [long] }).step[long.key].text, "Up to 300 characters.");
});

test("validation: the follow request is Instagram only and a public reply needs a comment trigger", () => {
  const ig = draftFromRecipe(RECIPES.find((r) => r.id === "follow")!);
  assert.equal(validateDraft(ig).ok, true);
  const fb = { ...ig, channel: "facebook" as const };
  assert.ok(Object.values(validateDraft(fb).step).some((s) => s.type === "Ask to follow works on Instagram only."));
  const dm = draftFromRecipe(RECIPES.find((r) => r.id === "dm")!);
  const reply = { ...blankStep("public_reply"), text: "thanks" };
  assert.ok(validateDraft({ ...dm, steps: [reply] }).step[reply.key].type);
  assert.deepEqual(stepsAllowed("whatsapp", "dm_keyword"), ["send_dm", "send_link"]);
  assert.deepEqual(stepsAllowed("instagram", "comment_keyword"), ["send_dm", "send_link", "ask_follow", "public_reply"]);
});

test("validation: keywords are optional for a story reply, absent for a story mention, and a bad post id is caught", () => {
  const sr = draftFromRecipe(RECIPES.find((r) => r.id === "story_reply")!);
  assert.equal(validateDraft(sr).ok, true);
  assert.equal(validateDraft({ ...sr, mediaIds: "17895695668004550, 18001" }).mediaIds, undefined);
  assert.ok(validateDraft({ ...sr, mediaIds: "bad id!" }).mediaIds);
  const sm = draftFromRecipe(RECIPES.find((r) => r.id === "story_mention")!);
  assert.equal(draftToPayload({ ...sm, keywords: "ignored" }).trigger.keywords.length, 0);
});

test("payload: trimmed, numbers as numbers, post ids only where the trigger has posts", () => {
  const d = { ...draftFromRecipe(RECIPES[0]), name: "  Promo ", keywords: "info\nharga", mediaIds: "123, 456", daily_limit: "50" };
  const p = draftToPayload(d);
  assert.equal(p.name, "Promo");
  assert.deepEqual(p.trigger, { keywords: ["info", "harga"], match: "contains", media_ids: ["123", "456"] });
  assert.equal(p.daily_limit, 50);
  const dm = draftToPayload({ ...draftFromRecipe(RECIPES.find((r) => r.id === "dm")!), mediaIds: "999" });
  assert.equal("media_ids" in dm.trigger, false);
  const link = { ...blankStep("send_link"), url: " https://a.test ", text: "" };
  assert.deepEqual(draftToPayload({ ...d, steps: [link] }).actions.steps, [{ type: "send_link", url: "https://a.test" }]);
});

test("a saved automation round-trips through the draft", () => {
  const a: Automation = {
    id: 1, client_id: 2, name: "X", channel: "instagram", trigger_type: "comment_keyword", trigger: { keywords: ["a", "b"], match: "exact", media_ids: ["9"] },
    actions: { steps: [{ type: "send_link", url: "https://a.test", text: "Here" }, { type: "send_dm", text: "Hi" }] }, enabled: true, daily_limit: 30,
  };
  const p = draftToPayload(draftFromAutomation(a));
  assert.deepEqual(p.trigger, a.trigger);
  assert.deepEqual(p.actions, a.actions);
  assert.equal(p.daily_limit, 30);
  assert.equal(p.enabled, true);
});

test("the trigger in plain words", () => {
  assert.equal(triggerSummary({ trigger_type: "comment_keyword", trigger: { keywords: ["info", "harga"], match: "contains" } }), "Someone comments “info” or “harga”");
  assert.equal(triggerSummary({ trigger_type: "comment_keyword", trigger: { keywords: ["info"], match: "exact", media_ids: ["1"] } }), "Someone comments “info” (exact words only) on 1 chosen post");
  assert.equal(triggerSummary({ trigger_type: "story_mention", trigger: { keywords: [], match: "contains" } }), "Someone mentions the account in a story");
  assert.equal(triggerSummary({ trigger_type: "story_reply", trigger: { keywords: [], match: "contains" } }), "Someone replies to a story");
  assert.equal(triggerSummary({ trigger_type: "dm_keyword", trigger: { keywords: ["a", "b", "c", "d", "e"], match: "contains" } }), "Someone sends a message with “a” or “b” or “c” +2");
  assert.equal(triggerSummary({ trigger_type: "comment_keyword", trigger: { keywords: ["a"], match: "contains" } }, (s) => (s === "Someone comments" ? "Seseorang berkomentar" : s)), "Seseorang berkomentar “a”");
  assert.ok(Object.keys(TRIGGER_NAME).length === 6);
});

test("steps in one line", () => {
  assert.equal(stepsSummary([{ type: "public_reply", text: "a" }, { type: "send_dm", text: "b" }]), "public reply + 1 message");
  assert.equal(stepsSummary([{ type: "send_dm", text: "a" }, { type: "send_link", url: "https://a.test" }, { type: "ask_follow", text: "c" }]), "2 messages + follow request");
});

test("the preview shows the trigger first, a public reply as a note, and what waits for a follow", () => {
  const p = buildPreview(draftFromRecipe(RECIPES[0]));
  assert.deepEqual(p.map((i) => i.side), ["in", "note", "out"]);
  assert.equal(p[0].text, "info");
  const f = buildPreview(draftFromRecipe(RECIPES.find((r) => r.id === "follow")!));
  assert.deepEqual(f.map((i) => i.side), ["in", "out", "note", "out"]);
  assert.equal(f[2].text, "Sent once they follow the account");
  const link = { ...blankStep("send_link"), text: "Here", url: "https://a.test" };
  assert.equal(buildPreview({ trigger_type: "dm_keyword", keywords: "", steps: [link] })[1].text, "Here\nhttps://a.test");
  assert.equal(buildPreview({ trigger_type: "dm_keyword", keywords: "", steps: [blankStep()] })[1].text, "(message)");
});

test("run reasons are plain words and colours follow the status", () => {
  assert.equal(reasonText("skipped", "no_permission"), "Meta has not granted message permission yet.");
  assert.equal(reasonText("skipped", "daily_limit"), "The daily limit was reached, so this one was left out.");
  assert.equal(reasonText("failed", "meta_190"), "The Meta token has expired. Connect it again in Configuration. (190)");
  assert.equal(reasonText("failed", "meta_999"), "Meta refused the message. (999)");
  assert.equal(reasonText("failed", "network"), "Could not reach Meta. Nothing was sent.");
  assert.equal(reasonText("sent", null), "Message sent.");
  assert.equal(reasonText("sent", "awaiting_follow"), "Asked them to follow first. The rest is sent once they follow.");
  assert.equal(reasonText("failed", "weird"), "Stopped: weird");
  assert.equal(runTone("sent", null), "good");
  assert.equal(runTone("sent", "awaiting_follow"), "accent");
  assert.equal(runTone("skipped", "no_permission"), "warn");
  assert.equal(runTone("skipped", "daily_limit"), "neutral");
  assert.equal(runTone("failed", "meta_190"), "crit");
});

test("the prerequisites note shows until something was sent", () => {
  assert.equal(noRunEverSent([]), true);
  assert.equal(noRunEverSent([{ sent_total: 0 }, {}]), true);
  assert.equal(noRunEverSent([{ sent_total: 0 }, { sent_total: 3 }]), false);
});

test("an API refusal lands under the field it is about", () => {
  assert.equal(errorField("Give the automation a name."), "name");
  assert.equal(errorField("Add at least one keyword"), "keywords");
  assert.equal(errorField("Each keyword must be 1 to 60 characters"), "keywords");
  assert.equal(errorField("A media id looks wrong"), "mediaIds");
  assert.equal(errorField("daily_limit must be 1 to 1000"), "limit");
  assert.equal(errorField("Give 1 to 6 steps"), "steps");
  assert.equal(errorField("A link must be a full https address"), "steps");
  assert.equal(errorField("Ask to follow works on Instagram only"), "steps");
  assert.equal(errorField("That trigger does not exist on this channel"), "general");
  assert.equal(errorField("Request failed (500)"), "general");
});
