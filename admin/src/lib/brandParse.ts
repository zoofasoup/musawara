// Turns the plain text of a brand knowledge section into pieces the page can draw: colour swatches, font specimens,
// "use / avoid" word chips, hashtags, product cards and price tables. Writers keep typing plain text (one line per point,
// "- " for a list, "1. Name" above a product's lines); anything not recognised stays readable text. Pure and tested.

export type Block =
  | { type: "p"; text: string }
  | { type: "kv"; label: string; text: string; chips?: string[]; prices?: Price[] }
  | { type: "list"; ordered: boolean; items: Item[] }
  | { type: "group"; title: string; items: Item[] };
export type Item = { text: string; label?: string; chips?: string[]; prices?: Price[] };
export type Price = { label: string; amount: string };
export type Swatch = { hex: string; label: string; note?: string };
export type Font = { name: string; use?: string };

const HEX = /#[0-9a-fA-F]{6}\b/g;
const BULLET = /^\s*[-•*]\s+/;
const NUMBERED = /^\s*\d+[.)]\s+/;

/** "Label: rest" with a short label, not a URL or a time. */
function splitLabel(line: string): { label: string; text: string } | null {
  const m = /^([^:]{1,40}):\s+(.+)$/.exec(line);
  if (!m || /https?$/i.test(m[1]) || /\d$/.test(m[1])) return null;
  return { label: m[1].trim(), text: m[2].trim() };
}

/** Two or more "name Rp 150.000" parts joined by ";" read as a price list. */
export function prices(text: string): Price[] | undefined {
  const split = (re: RegExp) => text.split(re).map((p) => p.trim()).filter(Boolean);
  let parts = split(/;\s*/);
  if (parts.length < 2) parts = split(/,\s+/); // "140 gr Rp120.000, 260 gr Rp200.000"
  if (parts.length < 2) return undefined;
  const out: Price[] = [];
  for (const p of parts) {
    const m = /^(.*?)\s*(Rp\s?[\d.,]+(?:\s?(?:rb|jt|ribu|juta))?)\.?$/i.exec(p);
    if (!m) return undefined;
    out.push({ label: m[1].replace(/[:\s]+$/, "") || "Price", amount: m[2].replace(/^Rp\s?/i, "Rp") });
  }
  return out;
}

/** Three or more short comma-separated terms ("batuk, tenggorokan gatal, ...") read as chips. */
export function chips(text: string): string[] | undefined {
  const parts = text.replace(/\.$/, "").split(/,\s*|\s+(?:dan|and)\s+(?=[^,]*$)/).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 3 || parts.some((p) => p.length > 32 || p.split(" ").length > 4)) return undefined;
  return parts;
}

function item(text: string): Item {
  const kv = splitLabel(text);
  if (kv) return { text: kv.text, label: kv.label, prices: prices(kv.text), chips: prices(kv.text) ? undefined : chips(kv.text) };
  return { text, prices: prices(text) };
}

/** Plain text to blocks: paragraphs, "Label: text" lines, bullet and numbered lists, and "1. Name" headings over bullets. */
export function blocks(body: string): Block[] {
  const lines = body.split("\n").map((l) => l.trimEnd());
  const out: Block[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    if (NUMBERED.test(line) && BULLET.test(lines[i + 1] ?? "")) {
      const items: Item[] = [];
      while (BULLET.test(lines[i + 1] ?? "")) items.push(item(lines[++i].replace(BULLET, "")));
      out.push({ type: "group", title: line.replace(NUMBERED, "").trim(), items });
      continue;
    }
    const ordered = NUMBERED.test(line);
    if (ordered || BULLET.test(line)) {
      const re = ordered ? NUMBERED : BULLET;
      const prev = out[out.length - 1];
      const it = item(line.replace(re, "").trim());
      if (prev?.type === "list" && prev.ordered === ordered) prev.items.push(it);
      else out.push({ type: "list", ordered, items: [it] });
      continue;
    }
    const kv = splitLabel(line.trim());
    if (kv) {
      const pr = prices(kv.text);
      out.push({ type: "kv", ...kv, prices: pr, chips: pr ? undefined : chips(kv.text) });
    } else out.push({ type: "p", text: line.trim() });
  }
  return out;
}

/** Every hex colour with the words just before it as its name: "Hijau tua #014D0A (primer, CTA)" → Hijau tua, note "primer, CTA".
 *  "Campaign 12.12: hijau #375941, kuning #E7CB44" → hijau and kuning, both noted "Campaign 12.12". "Olive #ADB254 dan #8E9930" → two Olives. */
export function swatches(body: string): Swatch[] {
  const out: Swatch[] = [];
  const clean = (x: string) => x.replace(/\([^)]*\)/g, "").replace(/\b(dan|and)\b/gi, "").replace(/[,;/]+/g, " ").replace(/\s+/g, " ").trim();
  for (const raw of body.split("\n")) {
    if (!HEX.test(raw)) continue;
    HEX.lastIndex = 0;
    let line = raw.replace(BULLET, "").trim();
    const head = /^([^:#]{1,40}):\s*(?=.*#)/.exec(line);
    if (head) line = line.slice(head[0].length);
    const parts = line.split(/(#[0-9a-fA-F]{6}\b)/);
    let last = "";
    for (let i = 1; i < parts.length; i += 2) {
      const hex = parts[i].toUpperCase();
      const label = clean(parts[i - 1]) || last || head?.[1].trim() || hex;
      last = label;
      const note = /^\s*\(([^)]+)\)/.exec(parts[i + 1] ?? "")?.[1] ?? (head ? head[1].trim() : undefined);
      if (!out.some((x) => x.hex === hex)) out.push({ hex, label, note });
    }
  }
  return out;
}

/** "Font: Parkinsans untuk headline, SN Pro untuk caption" → two fonts with their use. */
export function fonts(body: string): Font[] {
  const line = body.split("\n").find((l) => /^\s*(?:[-•*]\s*)?(fonts?|typefaces?|tipografi|huruf)\s*:/i.test(l));
  if (!line) return [];
  return line
    .replace(/^[^:]*:\s*/, "")
    .replace(/\.$/, "")
    .split(/[,;]\s*/)
    .map((p) => {
      const m = /^(.+?)\s+(?:untuk|for|buat)\s+(.+)$/i.exec(p.trim());
      return m ? { name: m[1].trim(), use: m[2].trim() } : { name: p.trim() };
    })
    .filter((f) => f.name);
}

export type Vocab = { use: string[]; avoid: string[]; tags: string[]; rest: string };

/** Lines starting "Pakai:" / "Use:" and "Hindari:" / "Avoid:" become chip lists; hashtags are collected; the other lines stay text. */
export function vocabulary(body: string): Vocab {
  const terms = (s: string) => {
    const quoted = [...s.matchAll(/["“”']([^"“”']{1,60})["“”']/g)].map((m) => m[1].trim());
    const rest = s.replace(/["“”'][^"“”']{1,60}["“”']/g, "").split(/[,;]\s*/).map((t) => t.replace(/\.$/, "").trim()).filter((t) => t && t.length <= 60);
    return [...quoted, ...rest];
  };
  const v: Vocab = { use: [], avoid: [], tags: [], rest: "" };
  const left: string[] = [];
  for (const raw of body.split("\n")) {
    const line = raw.replace(BULLET, "").trim();
    const m = /^(pakai|gunakan|use|do|hindari|jangan pakai|avoid|don'?t)\s*:\s*(.+)$/i.exec(line);
    if (m) (/^(pakai|gunakan|use|do)$/i.test(m[1]) ? v.use : v.avoid).push(...terms(m[2]));
    else if (/^(hashtags?|tagar)\s*:/i.test(line)) v.tags.push(...(line.match(/#[\p{L}\p{N}_]+/gu) ?? []));
    else left.push(raw);
  }
  v.rest = left.join("\n").trim();
  return v;
}

/** Black or white text on a swatch, whichever reads better. */
export function inkOn(hex: string): "dark" | "light" {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "dark" : "light";
}

/** The first sentence, for the at-a-glance card. */
export function firstSentence(text: string): string {
  const flat = text.replace(/\s*\n\s*/g, " ").trim();
  const m = /^(.+?[.!?])(\s|$)/.exec(flat);
  return (m ? m[1] : flat).slice(0, 220);
}
