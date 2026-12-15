import test from "node:test";
import assert from "node:assert/strict";
import { dueLabel } from "./dueLabel.ts";

test("a past date is late, in both languages, with singular and plural", () => {
  assert.deepEqual(dueLabel("2026-12-13", "Production", "2026-12-14", "en"), { text: "1 day late", late: true, days: -1 });
  assert.equal(dueLabel("2026-09-29", "Production", "2026-12-14", "en")?.text, "76 days late");
  assert.equal(dueLabel("2026-09-29", "Production", "2026-12-14", "id")?.text, "terlambat 76 hari");
});

test("today and the future are not late", () => {
  assert.equal(dueLabel("2026-12-14", "Ideation", "2026-12-14", "id")?.text, "Hari ini");
  assert.deepEqual(dueLabel("2026-12-17", "Ideation", "2026-12-14", "en"), { text: "In 3 days", late: false, days: 3 });
});

test("nothing to say without a date or once the card is scheduled, posted or failed", () => {
  assert.equal(dueLabel(null, "Production", "2026-12-14", "en"), null);
  for (const p of ["Scheduled", "Posted", "Failed"]) assert.equal(dueLabel("2026-01-01", p, "2026-12-14", "en"), null);
});
