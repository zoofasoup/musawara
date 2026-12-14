// Monthly page audit: the same measurements on every page, for every role, at 1440px and 375px.
// Needs the local audit app running (node dev/audit-server.mjs) and playwright-core with a Chromium:
//   npm run audit:pages            (playwright-core is a dev dependency; writes ../docs/page-audit-<today>/)
//   or: PW_DIR=<folder with node_modules/playwright-core> node dev/page-audit.mjs <out-dir>
// Writes <out-dir>/<role>-<slug>-<width>.jpg and <out-dir>/results.json.
// What it measures per page (same rules as docs/prompts/page-audit-and-oss.md, A3):
//   load: ms until the network is quiet and no skeleton is left; API and total requests; console errors
//   mobile (375px): horizontal scroll, tap targets under 44px
//   a11y: buttons/links without a name, text under 4.5:1 contrast, keyboard focus that shows no ring
//   template: h1 count, primary buttons, date filter present
//   states: loading (API slowed by 2 s: is a skeleton shown?), empty (every list in every API answer emptied), error (API 500: is a retry shown?)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(path.join(process.env.PW_DIR ?? process.cwd(), 'noop.js'));
const { chromium } = require('playwright-core');
const out = path.resolve(process.argv[2] ?? 'page-audit-out');
fs.mkdirSync(out, { recursive: true });
const BASE = process.env.AUDIT_URL ?? 'http://localhost:5181/admin';
const exe = process.env.CHROME ?? `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;

// Test logins from dev/audit-server.mjs (local data only).
const ROLES = {
  admin: { email: 'admin@musawara.id', password: 'musawara123' },
  konten: { email: 'konten@musawara.test', password: 'client123' },
  client: { email: 'team@musafar.id', password: 'client123' },
};
const PAGES = {
  admin: [
    ['beranda', '/'], ['tugasku', '/today'], ['tugasku-board', '/board'], ['klien', '/clients'],
    ['konten', '/planning'], ['konten-kartu', '/planning/1'], ['persetujuan', '/approvals'], ['proyek', '/projects'], ['proyek-detail', '/projects/1'],
    ['crm-inbox', '/crm/inbox'], ['crm-pipeline', '/crm/pipeline'], ['crm-followup', '/crm/tasks'], ['crm-kontak', '/crm/contacts'],
    ['crm-template', '/crm/templates'], ['crm-broadcast', '/crm/broadcasts'], ['crm-nomor', '/crm/connection'],
    ['input-data', '/input'], ['pengaturan', '/settings'], ['profil', '/profile'], ['styleguide', '/styleguide'],
    ['klien-ringkasan', '/c/1'], ['klien-iklan', '/c/1/creatives'], ['klien-penjualan', '/c/1/sales'], ['klien-konten', '/c/1/organic'],
    ['klien-persetujuan', '/c/1/approvals'], ['klien-brand', '/c/1/brand'], ['klien-laporan', '/c/1/report'], ['klien-file', '/c/1/assets'],
    ['klien-onboarding', '/c/1/onboarding'], ['klien900-ringkasan', '/c/900'], ['klien900-iklan', '/c/900/creatives'],
  ],
  konten: [['home', '/'], ['tugasku', '/today'], ['konten', '/planning'], ['proyek', '/projects'], ['proyek-detail', '/projects/1'], ['persetujuan', '/approvals'], ['klien', '/clients'], ['klien-ringkasan', '/c/1']],
  client: [['home', '/'], ['iklan', '/c/1/creatives'], ['laporan', '/c/1/report'], ['persetujuan', '/c/1/approvals'], ['brand', '/c/1/brand']],
  public: [['login', '/login'], ['invite', '/invite/bukan-token'], ['reset', '/reset/bukan-token'], ['share', '/share/demo-musafar-share-token']],
};
const WIDTHS = [[1440, 900], [375, 812]];
// ONLY=input-data,profil keeps just those page slugs (and ROLE=admin one role), for a quick re-check while fixing.
const only = process.env.ONLY?.split(',');
for (const [role, list] of Object.entries(PAGES)) {
  if (process.env.ROLE && process.env.ROLE !== role) PAGES[role] = [];
  else if (only) PAGES[role] = list.filter(([slug]) => only.includes(slug));
}

// Runs in the page: everything measurable from the DOM.
function inspect() {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const name = (el) => (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') && document.getElementById(el.getAttribute('aria-labelledby'))?.textContent || el.textContent || el.getAttribute('title') || el.querySelector('img[alt]')?.alt || '').trim();
  const interactive = [...document.querySelectorAll('a[href],button,input,select,textarea,[role=button],[role=tab],[tabindex]:not([tabindex="-1"])')].filter(vis);
  const unnamed = interactive.filter((el) => ['A', 'BUTTON'].includes(el.tagName) || el.getAttribute('role') === 'button').filter((el) => !name(el)).map((el) => el.outerHTML.slice(0, 120));
  const small = interactive.filter((el) => !(el.getAttribute('aria-hidden') === 'true' || el.tabIndex === -1 && el.tagName === 'INPUT')).filter((el) => { const r = el.getBoundingClientRect(); return r.height < 44 || r.width < 44; })
    .filter((el) => !(el.tagName === 'A' && getComputedStyle(el).display === 'inline')).map((el) => `${el.tagName.toLowerCase()} "${name(el).slice(0, 30)}" ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`);
  // Any CSS colour (rgb, oklab, oklch…) to [r,g,b,a] through a canvas, so modern colour spaces are read right.
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = (c) => { if (!c) return null; cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const [r, g, b, a] = cv.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  // Background seen behind the text: translucent layers composited over the first opaque one (backdrop blur ignored).
  const bgOf = (el) => { const layers = []; for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; } }
    let out = [255, 255, 255]; for (const [r, g, b, a] of layers.reverse()) out = [r * a + out[0] * (1 - a), g * a + out[1] * (1 - a), b * a + out[2] * (1 - a)]; return out; };
  const lowContrast = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    if (!vis(el)) continue;
    const s = getComputedStyle(el); const fg = rgb(s.color); if (!fg) continue;
    const a = lum(fg), b = lum(bgOf(el)); const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const large = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && Number(s.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5)) lowContrast.push(`"${el.textContent.trim().slice(0, 30)}" ${ratio.toFixed(1)}`);
  }
  const primary = [...document.querySelectorAll('button,a')].filter(vis).filter((el) => /bg-clip-border/.test(el.className) && /text-white/.test(el.className)).map((el) => name(el).slice(0, 30));
  return {
    title: document.querySelector('h1')?.textContent?.trim() ?? null,
    h1: document.querySelectorAll('h1').length,
    overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
    scrollWidth: document.documentElement.scrollWidth,
    interactive: interactive.length,
    unnamed: unnamed.slice(0, 8), unnamedCount: unnamed.length,
    small: small.slice(0, 8), smallCount: small.length,
    lowContrast: lowContrast.slice(0, 8), lowContrastCount: lowContrast.length,
    primary,
    dateFilter: !!document.querySelector('[aria-label*="period" i],[aria-label*="periode" i],[aria-label*="range" i]'),
    skeleton: document.querySelectorAll('.animate-pulse').length,
    retry: /Try again|Coba lagi/.test(document.body.innerText),
    textStart: document.body.innerText.replace(/\s+/g, ' ').slice(0, 220),
  };
}

async function focusCheck(page) {
  let shown = 0, missing = [];
  await page.mouse.click(1, 1).catch(() => {});
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    const r = await page.evaluate(() => {
      const el = document.activeElement; if (!el || el === document.body) return null;
      const look = () => { const s = getComputedStyle(el); return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.borderColor, s.backgroundColor].join('|'); };
      const focused = look(); el.blur(); const plain = look(); el.focus({ preventScroll: true });
      const ring = focused !== plain;
      return { ring, label: (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 30) };
    });
    if (!r) continue;
    if (r.ring) shown++; else missing.push(r.label);
  }
  return { shown, missing: missing.slice(0, 6), missingCount: missing.length };
}

const emptyAll = (v) => (Array.isArray(v) ? [] : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, emptyAll(x)])) : v);

async function settle(page, t0) {
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await page.waitForFunction(() => !document.querySelector('.animate-pulse'), null, { timeout: 8000 }).catch(() => {});
  return Date.now() - t0;
}

const browser = await chromium.launch({ executablePath: exe });
const results = [];
for (const [role, pages] of Object.entries(PAGES)) {
  for (const [w, h] of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 768, hasTouch: w < 768 });
    await ctx.addInitScript(() => { try { localStorage.setItem('ma_lang', 'id'); } catch {} });
    if (ROLES[role]) {
      const r = await ctx.request.post(`${BASE.replace(/\/admin$/, '')}/api/auth/login`, { data: ROLES[role] });
      if (!r.ok()) { console.error(role, 'login failed', r.status(), await r.text()); continue; }
    }
    for (const [slug, route] of pages) {
      const page = await ctx.newPage();
      const errors = []; let api = 0, total = 0, failed = [];
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 140)));
      page.on('request', (r) => { total++; if (r.url().includes('/api/')) api++; });
      page.on('requestfinished', async (r) => { const s = (await r.response())?.status(); if (s >= 400 && r.url().includes('/api/')) failed.push(`${s} ${new URL(r.url()).pathname}`); });
      const t0 = Date.now();
      await page.goto(BASE + route, { waitUntil: 'domcontentloaded' }).catch((e) => errors.push(String(e)));
      const ms = await settle(page, t0);
      const d = await page.evaluate(inspect);
      const file = `${role}-${slug}-${w}.jpg`;
      await page.screenshot({ path: path.join(out, file), type: 'jpeg', quality: 62 });
      const row = { role, slug, route, width: w, finalUrl: page.url().replace(BASE, ''), ms, api, total, failed, errors: errors.slice(0, 5), shot: file, ...d };
      if (w === 1440) row.focus = await focusCheck(page);
      await page.close();

      // States, once per page at desktop width, for signed-in roles.
      if (w === 1440 && ROLES[role]) {
        const states = {};
        for (const kind of ['loading', 'empty', 'error']) {
          const p = await ctx.newPage();
          await p.route('**/api/**', async (rt) => {
            const u = rt.request().url();
            if (u.includes('/api/auth/')) return rt.continue();
            if (kind === 'loading') { await new Promise((ok) => setTimeout(ok, 2500)); return rt.continue().catch(() => {}); }
            if (kind === 'error') return rt.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"Simulated server error"}' });
            const res = await rt.fetch().catch(() => null); if (!res) return rt.abort();
            let body = await res.text(); try { body = JSON.stringify(emptyAll(JSON.parse(body))); } catch {}
            return rt.fulfill({ status: res.status(), headers: res.headers(), body });
          });
          await p.goto(BASE + route, { waitUntil: 'domcontentloaded' }).catch(() => {});
          if (kind === 'loading') await p.waitForTimeout(900); else await settle(p, Date.now());
          const s = await p.evaluate(inspect).catch(() => ({}));
          const shot = `${role}-${slug}-${kind}.jpg`;
          await p.screenshot({ path: path.join(out, shot), type: 'jpeg', quality: 55 }).catch(() => {});
          states[kind] = { skeleton: s.skeleton, retry: s.retry, text: s.textStart, shot };
          await p.close();
        }
        row.states = states;
      }
      results.push(row);
      console.log(role, w, slug, `${ms}ms`, `api=${api}`, row.finalUrl);
    }
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 1));
console.log('done', results.length);
