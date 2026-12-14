import test from "node:test";
import assert from "node:assert/strict";
import { nextSort, sortRows } from "./tableSort.ts";

test("clicking the sorted column flips it, a new column starts at its first direction", () => {
  assert.deepEqual(nextSort({ key: "spend", dir: -1 }, "spend"), { key: "spend", dir: 1 });
  assert.deepEqual(nextSort({ key: "spend", dir: 1 }, "spend"), { key: "spend", dir: -1 });
  assert.deepEqual(nextSort({ key: "spend", dir: 1 }, "leads"), { key: "leads", dir: -1 });
  assert.deepEqual(nextSort({ key: "spend", dir: -1 }, "name", 1), { key: "name", dir: 1 });
});

const rows = [
  { n: "b", cpl: 30, leads: 2 },
  { n: "a", cpl: null, leads: null },
  { n: "c", cpl: 10, leads: 5 },
];

test("numbers sort both ways", () => {
  assert.deepEqual(sortRows(rows, (r) => r.leads, -1).map((r) => r.n), ["c", "b", "a"]);
  assert.deepEqual(sortRows(rows, (r) => r.leads, 1).map((r) => r.n), ["a", "b", "c"]);
});

test("a missing cost counts as the worst: last when sorting cheapest first", () => {
  assert.deepEqual(sortRows(rows, (r) => r.cpl, 1, true).map((r) => r.n), ["c", "b", "a"]);
  assert.deepEqual(sortRows(rows, (r) => r.cpl, -1, true).map((r) => r.n), ["a", "b", "c"]);
});

test("text sorts by name and does not change the input", () => {
  const copy = [...rows];
  assert.deepEqual(sortRows(rows, (r) => r.n, 1).map((r) => r.n), ["a", "b", "c"]);
  assert.deepEqual(rows, copy);
});
