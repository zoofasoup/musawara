import test from "node:test";
import assert from "node:assert/strict";
import { JARGON, jargonFor } from "./jargon.ts";
import { ID } from "./i18n.ts";

test("every metric the client sees has a plain explanation", () => {
  for (const k of ["Spend", "Leads", "CPL", "CPA", "ROAS", "CTR", "CPM", "Reach", "Impressions"]) assert.ok(jargonFor(k), k);
});

test("unknown labels and prototype keys get no explanation", () => {
  assert.equal(jargonFor("Profit after ads"), undefined);
  assert.equal(jargonFor("constructor"), undefined);
  assert.equal(jargonFor(null), undefined);
});

test("every explanation has an Indonesian translation", () => {
  for (const s of new Set(Object.values(JARGON))) assert.ok(ID[s], `missing Indonesian for "${s}"`);
  assert.ok(ID["What does this mean?"]);
});
