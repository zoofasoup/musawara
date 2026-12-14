// A travel sheet rarely says who booked together. Rows that closed the same day, for the same departure, from the same source and
// closer are one booking: one Purchase event for Meta, with the summed value. A booking code typed in the sheet always wins.
import test from "node:test";
import assert from "node:assert/strict";
import { buildSales, guessMapping, planMeta, toSheet } from "./conversions.ts";

const NOW = Math.floor(Date.parse("2026-12-09T05:00:00Z") / 1000);
const HEAD = ["Nama", "No. Whatsapp", "Tanggal Closing", "Paket Harga", "Tanggal Berangkat", "Sumber", "Umroh Consultant (UC)", "Kode Booking"];
const row = (name: string, phone: string, dep: string, price: number, source = "Ads IG", uc = "Roro", code = "") => [name, phone, "2026-12-01", String(price), dep, source, uc, code];
const build = async (rows: string[][]) => {
  const sheet = toSheet("Desember", [HEAD, ...rows]);
  return buildSales([sheet], guessMapping(sheet.headers), { clientId: 1, nowSec: NOW });
};

test("same closing day, departure, source and closer make one booking, whatever the room price", async () => {
  const built = await build([
    row("A satu", "081200000001", "2027-01-10", 100),
    row("A dua", "", "2027-01-10", 40),
    row("B lain berangkat", "081200000002", "2027-02-01", 100),
    row("C lain sumber", "081200000003", "2027-01-10", 100, "Walk In"),
    row("D lain UC", "081200000004", "2027-01-10", 100, "Ads IG", "Dina"),
  ]);
  const units = planMeta(built, {}, NOW);
  assert.deepEqual(units.map((u) => [u.count, u.value]).sort(), [[1, 100], [1, 100], [1, 100], [2, 140]]);
  assert.equal(built[0].group_key, built[1].group_key);
  assert.equal(built[0].group_auto, true);
  assert.equal(built[1].meta, "send", "the member without a phone travels with the booking");
});

test("a typed booking code wins over the guess, and without a departure date nobody is grouped", async () => {
  const typed = await build([
    row("E", "081200000005", "2027-01-10", 100, "Ads IG", "Roro", "BK-1"),
    row("F", "081200000006", "2027-01-10", 100, "Ads IG", "Roro", "BK-2"),
  ]);
  assert.notEqual(typed[0].group_key, typed[1].group_key);
  assert.equal(typed[0].group_auto, undefined);
  const none = await build([row("G", "081200000007", "", 100), row("H", "081200000008", "", 100)]);
  assert.deepEqual(none.map((r) => r.group_key), [null, null]);
});

test("the same rows give the same booking again, in any order", async () => {
  const a = await build([row("A satu", "081200000001", "2027-01-10", 100), row("A dua", "", "2027-01-10", 40)]);
  const b = await build([row("A dua", "", "2027-01-10", 40), row("A satu", "081200000001", "2027-01-10", 100)]);
  assert.equal(a[0].group_key, b[0].group_key);
});
