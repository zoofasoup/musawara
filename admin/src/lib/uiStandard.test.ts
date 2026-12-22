// Guards the UI standard: screens are built from components/ui and components/kit, not from restyled raw HTML.
// If this fails, use <Input>, <Textarea>, <NativeSelect>, <Checkbox> or <Btn> (see /styleguide and admin/CLAUDE.md).
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SRC = new URL("../", import.meta.url).pathname;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return files(p);
    return p.endsWith(".tsx") ? [p] : [];
  });
}

// Shared building blocks and vendored components are allowed to use raw elements.
const OWN = (p: string) => !/\/components\/(ui|reui)\//.test(p) && !p.endsWith("/pages/AstryxLab.tsx");
const screens = files(SRC).filter(OWN);

function offenders(re: RegExp, allow: (tag: string) => boolean = () => false): string[] {
  const out: string[] = [];
  for (const f of screens) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(re)) {
      if (allow(m[0])) continue;
      const line = src.slice(0, m.index).split("\n").length;
      out.push(`${relative(SRC, f)}:${line}  ${m[0].slice(0, 60).replace(/\s+/g, " ")}`);
    }
  }
  return out;
}

test("no raw <select> or <textarea>: use NativeSelect and Textarea", () => {
  assert.deepEqual(offenders(/<(select|textarea)\b/g), []);
});

test("no raw <input> except hidden file pickers: use Input and Checkbox", () => {
  const raw = offenders(/<input\b[^>]*>?/g, (tag) => /type="file"/.test(tag));
  assert.deepEqual(raw, []);
});

test("the old per-page style constants are gone", () => {
  assert.deepEqual(offenders(/\b(inputCls|fieldCls|selectCls|selectSmCls|btnCls)\b/g), []);
});

test("no hardcoded hex colours in screens (use the theme tokens), except a client's own brand colour fallback", () => {
  const hits = offenders(/#[0-9a-fA-F]{6}\b/g).filter((h) => !/brand_color/.test(h));
  // The two known fallbacks are for a client without a brand colour; anything new must use a token.
  const known = ["pages/ClientDashboard.tsx", "components/report/ReportView.tsx"];
  assert.deepEqual(hits.filter((h) => !known.some((k) => h.startsWith(k))), []);
});

test("every raw <button> is a deliberate custom control (tabs, chips, icon buttons), kept to a known list", () => {
  // Buttons should be Btn. Files below hold custom interactive widgets that are not plain buttons.
  const allowed = new Set([
    "components/AdminShell.tsx", "components/Kanban.tsx", "components/Layout.tsx", "components/kit.tsx", "components/ui.tsx", "components/MetricTrend.tsx", "pages/crm/inbox/MediaBlock.tsx", "components/Segmented.tsx",
    "components/DateRangePicker.tsx", "components/BackgroundPicker.tsx", "components/BlockEditor/index.tsx", "pages/projects/TaskDatabase.tsx", "components/EntityTable.tsx", "components/AlertFeed.tsx", "pages/AdminHome.tsx",
    "pages/Planning.tsx", "pages/Board.tsx", "pages/Approvals.tsx", "pages/Assets.tsx", "pages/Organic.tsx", "pages/BrandKnowledge.tsx", "pages/Conversions.tsx",
    "pages/SalesGrid.tsx", "pages/Login.tsx", "pages/Invite.tsx", "pages/Shopee.tsx", "pages/settings/MetaSection.tsx", "pages/settings/TeamSection.tsx",
    "pages/crm/AccountSwitcher.tsx", "pages/crm/CrmCampaigns.tsx", "pages/crm/broadcast/ReviewStep.tsx", "pages/crm/CrmContacts.tsx", "pages/crm/CrmTemplates.tsx",
    "pages/crm/inbox/ConversationList.tsx", "pages/crm/inbox/ThreadView.tsx", "pages/crm/pipeline/CrmPipeline.tsx",
  ]);
  const extra = offenders(/<button\b/g).filter((h) => !allowed.has(h.split(":")[0]));
  assert.deepEqual(extra, []);
});

test("cards use the soft panel look (rounded-2xl with the soft shadow), not the old flat rounded-xl card", () => {
  assert.deepEqual(offenders(/rounded-xl border border-border bg-surface(?! shadow)/g), []);
});

test("labelled form controls use FormField, not hand-written <label className=\"block …\"> markup", () => {
  assert.deepEqual(offenders(/<label className="block/g), []);
});

test("status colours come from lib/tone (Pill, Callout, TONE), not hand-written tint strings", () => {
  // kit.tsx keeps the Btn danger hover and the step badge; ThreadView floats a notice over the thread.
  const allowed = ["components/kit.tsx", "pages/crm/inbox/ThreadView.tsx"];
  const hits = offenders(/bg-(?:good|warn|crit)\/1\d\b/g).filter((h) => !allowed.some((a) => h.startsWith(a)));
  assert.deepEqual(hits, []);
});

test("in-page tabs use the pill Tabs (no underline variant) and chosen-value pickers use Segmented", () => {
  assert.deepEqual(offenders(/variant="line"/g), []);
  assert.deepEqual(offenders(/role="radiogroup"/g, () => false).filter((h) => !h.startsWith("components/Segmented.tsx")), []);
});

test("one date filter: a period is picked with RangeBar and useSharedRange, never a hand-made picker", () => {
  // Styleguide shows DateRangePicker on purpose (it is the component catalogue).
  const allowed = ["pages/Styleguide.tsx"];
  const skip = (h: string) => allowed.some((a) => h.startsWith(a));
  const own = (re: RegExp) => offenders(re).filter((h) => !skip(h) && !/^components\/(DateRangePicker|RangeBar)\.tsx/.test(h));
  // 1. no second range control or private range state
  assert.deepEqual(own(/\b(?:presets|presetByKey)\(|\buseState<DateRange>|import\s*\{[^}]*\bDateRangePicker\b/g), []);
  // 2. no option list of period values (7d, 30d, this_month, last_month, ytd ...); "month"/"week" alone are calendar views, not periods
  assert.deepEqual(own(/["'](?:(?:7|14|28|30|60|90|180|365)d|last_?\d+\w*|this_?(?:month|week)|last_?(?:month|week)|ytd)["']/gi), []);
  // 3. no from/to pair of date inputs (single date fields such as due or planned date are fine)
  assert.deepEqual(own(/<(?:Input|TextInput)\b[^>]*type="date"[^>]*aria-label="(?:From|To|Since|Until|Date from|Date to)\b|aria-label="(?:From|To|Since|Until|Date from|Date to)\b[^>]*type="date"/g), []);
  // 4. a page that renders RangeBar reads the shared range
  for (const f of screens) {
    const src = readFileSync(f, "utf8");
    if (/<RangeBar\b/.test(src)) assert.ok(/useSharedRange\(/.test(src), `${relative(SRC, f)} uses RangeBar without useSharedRange()`);
  }
});

// Pages routed in App.tsx: every `./pages/...` import (lazy or direct) except the prefetch list.
function routedPages(): string[] {
  const app = readFileSync(join(SRC, "App.tsx"), "utf8");
  const out = new Set<string>();
  for (const m of app.matchAll(/^(?:const \w+ = lazy\(\(\) => import\("|import \{[^}]*\} from ")\.\/(pages\/[^"]+)"/gm)) out.add(`${m[1]}.tsx`);
  return [...out];
}

test("every routed page renders PageHeader (allowlist: pages with another kind of title)", () => {
  const allowed: Record<string, string> = {
    "pages/Login.tsx": "auth screen",
    "pages/Reset.tsx": "auth screen",
    "pages/Invite.tsx": "auth screen",
    "pages/ShareView.tsx": "public share view, no app chrome",
    "pages/ClientReport.tsx": "renders ReportView, whose title is the client's name (team and share)",
    "pages/ClientDashboard.tsx": "client home: the client name is the title (h1 in its own header)",
    "pages/crm/CrmInbox.tsx": "full-height inbox; CrmFrame and the conversation list carry the title",
    "pages/crm/ai/AiAssistant.tsx": "chatbot page: its greeting is the title (sr-only h1), like a chat app",
  };
  const pages = routedPages();
  assert.ok(pages.length > 25, "found the routed pages in App.tsx");
  const missing = pages.filter((p) => !(p in allowed) && !/<PageHeader\b/.test(readFileSync(join(SRC, p), "utf8")));
  assert.deepEqual(missing, []);
  // Stale allowlist entries should be removed once a page gains a PageHeader or leaves the routes.
  assert.deepEqual(Object.keys(allowed).filter((p) => !pages.includes(p)), []);
});

test("no raw <h1> in pages: titles go through PageHeader (sr-only h1 is fine)", () => {
  const allowed: Record<string, string> = {
    "pages/Login.tsx": "auth screen",
    "pages/Reset.tsx": "auth screen",
    "pages/Invite.tsx": "auth screen",
    "pages/ClientDashboard.tsx": "client name as the title of the client home",
    "pages/crm/CrmCampaigns.tsx": "a broadcast's own name on its detail view",
  };
  const hits = offenders(/<h1\b[^>]*>?/g, (tag) => /sr-only/.test(tag)).filter((h) => h.startsWith("pages/") && !(h.split(":")[0] in allowed));
  assert.deepEqual(hits, []);
});

// Type and spacing scale (admin/CLAUDE.md "Type and spacing"): one scale for the whole app, so nothing looks accidental.
test("font sizes come from the five-step scale (text-xs, sm, base, lg, xl), never an arbitrary size", () => {
  const bad = offenders(/\btext-\[\d*\.?\d+(px|rem)\]/g);
  assert.deepEqual(bad, [], `use text-xs / text-sm / text-base / text-lg / text-xl:\n${bad.join("\n")}`);
});

test("spacing stays on the 4px grid: no half steps (1.5, 2.5, 3.5) in padding, margin, gap or space", () => {
  const bad = offenders(/(?<=[\s"'`:])-?(?:p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y|space-x|space-y)-(?:1\.5|2\.5|3\.5)(?![\w.])/g);
  assert.deepEqual(bad, [], `use the next step down (1, 2, 3):\n${bad.join("\n")}`);
});

// Dark mode (admin/CLAUDE.md "Dark mode"): white and black written into a screen stay white and black at night.
// Use the layer tokens instead (surface, pane, glass, rim, raised, tip/on-tip, on-ink, on-tone, on-accent, scrim).
test("no hardcoded white or black backgrounds, text or borders (use the theme tokens so dark mode works)", () => {
  const allowed: Record<string, string> = {
    "components/SecurityCard.tsx": "QR code: scanners need dark modules on white in both themes",
    "pages/crm/CrmConnection.tsx": "WhatsApp QR code: same reason",
    "pages/crm/inbox/MediaBlock.tsx": "photo lightbox: always black with white links, like every photo viewer",
    "pages/Organic.tsx": "format tag laid over a post's photo",
    "pages/BrandKnowledge.tsx": "label on the client's own colour swatch, picked by its lightness",
    "pages/settings/ClientsSection.tsx": "label over a logo photo, on the scrim",
  };
  const hits = offenders(/(?<![\w-])(?:bg|text|border)-(?:white|black)\b/g).filter((h) => !(h.split(":")[0] in allowed));
  assert.deepEqual(hits, [], `use a token (bg-surface, bg-pane/60, text-on-tone ...), see admin/CLAUDE.md "Dark mode":\n${hits.join("\n")}`);
});
