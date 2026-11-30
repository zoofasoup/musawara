import test from "node:test";
import assert from "node:assert/strict";
import { childDone, childOverdue, openFirst, outsideRange, projectVerdict, type Child, type ProjectDates } from "./projects.ts";

const P: ProjectDates = { start_date: "2026-12-01", end_date: "2026-12-22", status_override: null };
const task = (id: number, date: string | null, status = "todo"): Child => ({ kind: "task", id, title: `T${id}`, date, status });
const card = (id: number, date: string | null, progress = "Ideation", stage = "idea"): Child => ({ kind: "card", id, title: `C${id}`, date, progress, stage });
const v = (children: Child[], today: string, p: Partial<ProjectDates> = {}) => projectVerdict({ ...P, ...p }, children, today);

test("a card counts as done once it is scheduled or posted, a task when done", () => {
  assert.equal(childDone(card(1, null, "Scheduled")), true);
  assert.equal(childDone(card(1, null, "Posted")), true);
  assert.equal(childDone(card(1, null, "Ready to Post", "published")), true);
  assert.equal(childDone(card(1, null, "Ready to Post")), false);
  assert.equal(childDone(task(1, null, "review")), false);
  assert.equal(childDone(task(1, null, "done")), true);
  assert.equal(childOverdue(task(1, "2026-12-09"), "2026-12-10"), true);
  assert.equal(childOverdue(task(1, "2026-12-10"), "2026-12-10"), false, "due today is not overdue yet");
  assert.equal(childOverdue(card(1, "2026-12-30", "Failed"), "2026-12-10"), true);
});

test("overrides and completion win over everything else", () => {
  assert.equal(v([task(1, "2026-12-02")], "2027-01-05", { status_override: "cancelled" }).health, "cancelled");
  assert.equal(v([], "2026-12-05", { status_override: "paused" }).health, "paused");
  assert.equal(v([task(1, "2026-12-02", "done")], "2027-01-05").health, "done", "finished work is never late");
});

test("late, at risk (each reason) and on track", () => {
  const late = v([task(1, "2026-12-20"), task(2, null, "done")], "2026-12-25");
  assert.deepEqual([late.health, late.reason], ["late", "Ended 3 days ago, 1 open"]);
  assert.equal(v([task(1, "2026-12-22")], "2026-12-22").health !== "late", true, "the last day is still inside");
  assert.equal(v([task(1, "2026-12-03"), task(2, "2026-12-20")], "2026-12-05").reason, "1 item overdue");
  assert.equal(v([task(1, "2026-12-25")], "2026-12-02").reason, "1 item dated outside the project");
  const behind = v([task(1, "2026-12-21"), task(2, "2026-12-21"), task(3, "2026-12-21"), task(4, "2026-12-21")], "2026-12-12");
  assert.deepEqual([behind.health, behind.reason], ["at_risk", "50% of the time used, 0% done"]);
  assert.equal(v([], "2026-12-16").reason, "Ends within a week and has no items");
  assert.equal(v([], "2026-12-02").health, "on_track");
  const ok = v([task(1, "2026-12-20"), task(2, "2026-12-06"), task(3, null, "done")], "2026-12-04");
  assert.deepEqual([ok.health, ok.percent, ok.next?.id], ["on_track", 33, 2]);
});

test("the next action is the overdue item first, then the earliest, undated last", () => {
  const list = [task(1, null), task(2, "2026-12-20"), task(3, "2026-12-02"), task(4, "2026-12-01", "done")];
  assert.deepEqual(openFirst(list, "2026-12-10").map((c) => c.id), [3, 2, 1]);
  assert.deepEqual(outsideRange([task(1, "2026-11-30"), task(2, "2026-12-01"), task(3, "2026-12-23"), task(4, null)], P.start_date, P.end_date).map((c) => c.id), [1, 3]);
});
