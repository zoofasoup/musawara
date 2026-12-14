// What planMeta lets go to Meta from an upload: never a cancelled sale, never one another tool already sent,
// and never the same traveller twice when a booking was partly sent before.
import test from "node:test";
import assert from "node:assert/strict";
import { planMeta, type SaleRow } from "./conversions.ts";

const NOW = Math.floor(Date.parse("2026-12-09T05:00:00Z") / 1000);
const DAY = 86400;
let n = 0;
const sale = (o: Partial<SaleRow> = {}): SaleRow => {
  n++;
  return {
    sheet: "S", line: n, label: `P${n}`, source: "", consultant: "", group_key: null, has_contact: true, hashes: { ph: `h${n}` },
    departure: null, package: "", room: "", dp: null, pay_status: "paid",
    date: "2026-12-05", time: NOW - 4 * DAY, value: 100, sale_key: `k${n}`, status: "new", ...o,
  } as SaleRow;
};

test("a sale cancelled in the file is not sent, and does not add to its booking", () => {
  const a = sale({ group_key: "g" }), b = sale({ group_key: "g", pay_status: "cancelled" });
  const units = planMeta([a, b], {}, NOW);
  assert.equal(units.length, 1);
  assert.deepEqual([units[0].count, units[0].value, units[0].sale_keys], [1, 100, [a.sale_key]]);
  assert.equal(b.meta, "skip");
});

test("a sale cancelled or deleted in the app is not sent, even when the file still says paid", () => {
  const a = sale(), b = sale({ status: "saved" });
  assert.equal(planMeta([a, b], { [a.sale_key!]: "cancelled", [b.sale_key!]: "deleted" }, NOW).length, 0);
  assert.equal(a.meta, "skip");
  assert.equal(b.meta, "skip");
});

test("sales on or before the other tool's cutoff are not sent", () => {
  const before = sale({ date: "2026-11-30" }), on = sale({ date: "2026-12-01" }), after = sale({ date: "2026-12-02" });
  const units = planMeta([before, on, after], {}, NOW, { cutoff: "2026-12-01" });
  assert.deepEqual(units.map((u) => u.sale_keys), [[after.sale_key]]);
  assert.match(before.metaReason ?? "", /already sent up to 2026-12-01/);
});

test("a booking whose lead was already sent alone sends only the other travellers", () => {
  const fam = [1, 2, 3, 4].map(() => sale({ group_key: "fam", value: 250 }));
  const units = planMeta(fam, { [fam[0].sale_key!]: "sent" }, NOW);
  assert.equal(units.length, 1);
  assert.equal(units[0].count, 3);
  assert.equal(units[0].value, 750, "the lead's money is not counted twice");
  assert.ok(!units[0].sale_keys.includes(fam[0].sale_key!));
  assert.equal(fam[0].meta, "sent");
  assert.equal(fam[1].meta, "send");
});

test("a booking already fully sent is not sent", () => {
  const fam = [sale({ group_key: "x" }), sale({ group_key: "x" })];
  assert.equal(planMeta(fam, { [fam[0].sale_key!]: "sent", [fam[1].sale_key!]: "sent" }, NOW).length, 0);
  assert.deepEqual(fam.map((r) => r.meta), ["sent", "sent"]);
});
