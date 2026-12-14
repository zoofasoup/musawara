import test from "node:test";
import assert from "node:assert/strict";
import { checkDoc, docToText, mentionIds, notesToDoc } from "./pages.ts";

test("notes become one paragraph per line and read back as the same text", () => {
  const doc = notesToDoc("Goal\n\nLaunch on 10 Dec\r\nsecond");
  assert.equal(doc.length, 4);
  assert.deepEqual(doc[1], { type: "p", children: [{ text: "" }] });
  assert.equal(docToText(doc), "Goal\n\nLaunch on 10 Dec\nsecond");
  assert.equal(notesToDoc("").length, 1, "an empty note is one empty paragraph");
  assert.equal(notesToDoc(null).length, 1);
});

test("docToText flattens nested blocks, checkDoc refuses what is not a Plate value", () => {
  assert.equal(docToText([{ type: "ul", children: [{ type: "li", children: [{ text: "a" }, { text: "b", bold: true }] }] }]), "ab");
  assert.equal(checkDoc([{ type: "p", children: [{ text: "x" }] }]), null);
  assert.ok(checkDoc("nope"));
  assert.ok(checkDoc([{ type: "p" }]));
  assert.ok(checkDoc([null]));
  assert.ok(checkDoc([{ children: [{ text: "x".repeat(600 * 1024) }] }]), "over the size cap");
});

test("mentionIds finds every person once, in nested blocks too", () => {
  const m = (userId: number) => ({ type: "mention", userId, children: [{ text: "" }] });
  assert.deepEqual(mentionIds([{ type: "p", children: [{ text: "a" }, m(2), m(2)] }, { type: "ul", children: [{ type: "li", children: [m(5)] }] }]).sort(), [2, 5]);
  assert.deepEqual(mentionIds([{ type: "p", children: [{ type: "mention", userId: "2", children: [] }] }]), [], "ids must be numbers");
  assert.deepEqual(mentionIds("x"), []);
});
