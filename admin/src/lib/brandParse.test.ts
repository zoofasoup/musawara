import test from "node:test";
import assert from "node:assert/strict";
import { blocks, chips, firstSentence, fonts, inkOn, prices, swatches, vocabulary } from "./brandParse.ts";

test("swatches take the words around a hex as its name and the brackets as a note", () => {
  const s = swatches("Dominan terang.\n- Latar #FDFDFA\n- Hijau tua #014D0A (primer, CTA, caption)\n- Olive #ADB254 dan #8E9930\n- Lagi #014d0a\n- Campaign 11.11 / 12.12: hijau #375941, kuning promo #E7CB44");
  assert.deepEqual(s, [
    { hex: "#FDFDFA", label: "Latar", note: undefined },
    { hex: "#014D0A", label: "Hijau tua", note: "primer, CTA, caption" },
    { hex: "#ADB254", label: "Olive", note: undefined },
    { hex: "#8E9930", label: "Olive", note: undefined },
    { hex: "#375941", label: "hijau", note: "Campaign 11.11 / 12.12" },
    { hex: "#E7CB44", label: "kuning promo", note: "Campaign 11.11 / 12.12" },
  ]);
});

test("fonts are read with their use", () => {
  assert.deepEqual(fonts("x\nFont: Parkinsans untuk headline, SN Pro untuk caption dan isi."), [
    { name: "Parkinsans", use: "headline" },
    { name: "SN Pro", use: "caption dan isi" },
  ]);
  assert.deepEqual(fonts("no fonts here"), []);
});

test("vocabulary splits use, avoid and hashtags and keeps the other lines", () => {
  const v = vocabulary('Pakai: "membantu meredakan batuk", "mengandung".\nHindari: "menyembuhkan", klaim penyakit tertentu.\nJangan pisahkan dua nama.\nHashtag: #napaslega #jaga_ini');
  assert.deepEqual(v.use, ["membantu meredakan batuk", "mengandung"]);
  assert.deepEqual(v.avoid, ["menyembuhkan", "klaim penyakit tertentu"]);
  assert.deepEqual(v.tags, ["#napaslega", "#jaga_ini"]);
  assert.equal(v.rest, "Jangan pisahkan dua nama.");
});

test("a numbered line over bullets becomes a group; price lists and term lists are recognised", () => {
  const b = blocks("Intro line.\n1. Herbal Alam, 30 mL\n- Harga: 1 botol Rp150.000; Buy 1 Get 1 Rp285.000\n- Simpan di bawah 30°C\n\nLangsung: Naturafit, JSR, Jianying, Hercolife.");
  assert.equal(b[0].type, "p");
  assert.equal(b[1].type, "group");
  if (b[1].type !== "group") return;
  assert.equal(b[1].title, "Herbal Alam, 30 mL");
  assert.deepEqual(b[1].items[0].prices, [{ label: "1 botol", amount: "Rp150.000" }, { label: "Buy 1 Get 1", amount: "Rp285.000" }]);
  assert.equal(b[1].items[1].text, "Simpan di bawah 30°C");
  assert.deepEqual(b[2], { type: "kv", label: "Langsung", text: "Naturafit, JSR, Jianying, Hercolife.", prices: undefined, chips: ["Naturafit", "JSR", "Jianying", "Hercolife"] });
});

test("plain bullet lists stay lists, long sentences never become chips", () => {
  const b = blocks("- Edukasi: batuk, daya tahan tubuh, cara pakai\n- Promo tanggal kembar");
  assert.equal(b.length, 1);
  assert.equal(b[0].type === "list" && b[0].items.length, 2);
  assert.equal(chips("Kalimat panjang yang menjelaskan sesuatu, lalu lanjut lagi dengan banyak kata, dan selesai"), undefined);
  assert.equal(prices("Rp150.000 saja"), undefined);
  assert.deepEqual(prices("140 gr Rp120.000, 260 gr Rp200.000"), [{ label: "140 gr", amount: "Rp120.000" }, { label: "260 gr", amount: "Rp200.000" }]);
  assert.equal(prices("Shopee, Tokopedia, Instagram"), undefined);
});

test("ink choice and first sentence", () => {
  assert.equal(inkOn("#FDFDFA"), "dark");
  assert.equal(inkOn("#014D0A"), "light");
  assert.equal(firstSentence("Herbal alam dari dua bahan. Praktis."), "Herbal alam dari dua bahan.");
});
