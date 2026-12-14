// The demo CRM on this computer, with invented data and a pretend WhatsApp.
//   npm run demo              start (creates the demo data the first time)
//   npm run demo -- --reset   throw the demo data away and start fresh (chat times become recent again)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { BUSINESS, LEADS, NOTES, TASKS, phone } from './data.mjs';

const here = import.meta.dirname;
const admin = path.dirname(here);
const dataDir = path.join(here, '.data');
const WA_CRM_DIR = path.resolve(process.env.WA_CRM_DIR || path.join(os.homedir(), 'Projects', 'wa-crm'));
const APP = 'http://localhost:8790';
const GATEWAY = 'http://127.0.0.1:3999';
const EMAIL = 'demo@safarcahaya.test';
const wrangler = path.join(admin, 'node_modules', '.bin', 'wrangler');
const config = path.join(here, 'wrangler.jsonc');
const d1 = path.join(dataDir, 'd1');

if (!fs.existsSync(path.join(WA_CRM_DIR, 'server.js'))) throw new Error(`Gateway code not found in ${WA_CRM_DIR}. Set WA_CRM_DIR.`);
for (const url of [APP, GATEWAY]) {
  if (await fetch(url, { signal: AbortSignal.timeout(1000) }).catch(() => null)) throw new Error(`Something is already running on ${url}. Stop it first.`);
}
if (process.argv.includes('--reset')) fs.rmSync(dataDir, { recursive: true, force: true });
const seededMark = path.join(dataDir, 'seeded');
const fresh = !fs.existsSync(seededMark);
if (fresh) fs.rmSync(dataDir, { recursive: true, force: true });
fs.mkdirSync(dataDir, { recursive: true });

// Secrets made on this computer for this demo only.
const secretsFile = path.join(dataDir, 'secrets.json');
const random = (n) => crypto.randomBytes(n).toString('base64url');
if (!fs.existsSync(secretsFile)) fs.writeFileSync(secretsFile, JSON.stringify({ jwt: random(32), gateway: random(32), bootstrap: random(32), password: random(12) }), { mode: 0o600 });
const secrets = JSON.parse(fs.readFileSync(secretsFile, 'utf8'));
fs.writeFileSync(path.join(here, '.dev.vars'), `JWT_SECRET=${secrets.jwt}\nADMIN_BOOTSTRAP_TOKEN=${secrets.bootstrap}\nWA_GATEWAY_URL=${GATEWAY}\nWA_GATEWAY_TOKEN=${secrets.gateway}\n`, { mode: 0o600 });

function run(cmd, args, env = {}) {
  const r = spawnSync(cmd, args, { cwd: admin, env: { ...process.env, ...env }, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${path.basename(cmd)} ${args.join(' ')} failed\n${r.stdout}\n${r.stderr}`);
}
const d1Run = (...args) => run(wrangler, ['d1', ...args, '--local', '--persist-to', d1, '-c', config], { CI: '1' });

// Only what the gateway needs: nothing from the real server's settings can leak in.
const gatewayEnv = { PATH: process.env.PATH, HOME: process.env.HOME, HOST: '127.0.0.1', PORT: '3999', DATA_DIR: path.join(dataDir, 'gateway'), GATEWAY_TOKEN: secrets.gateway, WA_CRM_DIR, WA_DISABLE_CLIENTS: '1' };

console.log('Building the CRM...');
run(path.join(admin, 'node_modules', '.bin', 'vite'), ['build'], { VITE_APP_MODE: 'crm' });

if (fresh) {
  console.log('Making demo data...');
  d1Run('migrations', 'apply', 'crm-demo-local');
  d1Run('execute', 'crm-demo-local', '--command', `INSERT INTO clients (id,name,slug,brand_color) VALUES (1,'${BUSINESS}','demo','#2f6f5e')`);
  const seed = spawnSync(process.execPath, [path.join(here, 'seed-gateway.mjs')], { env: gatewayEnv, stdio: 'inherit' });
  if (seed.status !== 0) throw new Error('Gateway demo data failed');
}

const children = [];
const stop = (code = 0) => { for (const c of children) c.kill('SIGTERM'); process.exit(code); };
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
function start(name, cmd, args, opts) {
  const log = fs.openSync(path.join(dataDir, `${name}.log`), 'w');
  const child = spawn(cmd, args, { ...opts, stdio: ['ignore', log, log] });
  child.on('exit', (code) => { console.error(`${name} stopped (${code}). See admin/demo/.data/${name}.log`); stop(1); });
  children.push(child);
}
start('gateway', process.execPath, ['--import', path.join(here, 'register.mjs'), 'server.js'], { cwd: WA_CRM_DIR, env: gatewayEnv });
start('app', wrangler, ['dev', '-c', config, '--port', '8790', '--ip', '127.0.0.1', '--persist-to', d1], { cwd: admin, env: process.env });

async function waitFor(url) {
  for (let i = 0; i < 120; i++) {
    const r = await fetch(url, { signal: AbortSignal.timeout(2000) }).catch(() => null);
    if (r?.ok) return;
    await new Promise((done) => setTimeout(done, 500));
  }
  throw new Error(`No answer from ${url}`);
}

/** Pipeline, fields, tasks and notes go through the app's own API, so they obey its rules. */
async function seedApp() {
  const boot = await fetch(`${APP}/api/auth/bootstrap`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${secrets.bootstrap}` }, body: JSON.stringify({ email: EMAIL, password: secrets.password, name: 'Admin Demo' }) });
  if (!boot.ok) throw new Error(`Creating the demo login failed: ${boot.status} ${await boot.text()}`);
  const cookie = boot.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const api = async (method, url, body) => {
    const r = await fetch(`${APP}/api/${url}${url.includes('?') ? '&' : '?'}account=1`, { method, headers: { cookie, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    if (!r.ok) throw new Error(`${method} ${url}: ${r.status} ${await r.text()}`);
    return r.json();
  };
  await api('GET', 'pipeline');
  await api('POST', 'pipeline/fields/preset', { preset: 'travel' });
  const { stages, fields, owners } = await api('GET', 'pipeline');
  // Indonesian column names, as a travel business would set them.
  const names = ['Baru', 'Dihubungi', 'Tertarik', 'Penawaran', 'Closing', 'Batal'];
  for (const [i, stage] of stages.entries()) if (names[i]) await api('PATCH', `pipeline/stages/${stage.id}`, { name: names[i] });
  const day = (offset) => new Date(Date.now() + 7 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);
  for (const [person, stage, value, close, values] of LEADS) {
    const p = phone(person);
    const filled = Object.fromEntries(Object.entries(values).map(([label, v]) => [String(fields.find((f) => f.label === label).id), v]));
    if (Object.keys(filled).length) await api('PUT', `pipeline/values/${p}`, { values: filled });
    // Every card starts in the first column and moves on, so the funnel report has a history.
    for (const column of stages.slice(0, stage + 1).filter((s, i) => i === stage || s.kind === 'open')) {
      await api('PUT', `pipeline/leads/${p}`, { stage_id: column.id, value_idr: value, expected_close: close === null ? null : day(close), owner_user_id: owners[0]?.id ?? null });
    }
  }
  for (const [person, title, offset] of TASKS) await api('POST', 'crm-tasks', { phone: phone(person), title, due_date: day(offset) });
  for (const [person, body] of NOTES) await api('POST', 'crm-tasks/notes', { phone: phone(person), body });
}

try {
  await waitFor(`${GATEWAY}/api/health`);
  await waitFor(`${APP}/api/health`);
  if (fresh) {
    await seedApp();
    fs.writeFileSync(seededMark, new Date().toISOString());
  }
} catch (e) {
  console.error(e.message);
  stop(1);
}
console.log(`\nDemo ready: ${APP}\n  email:    ${EMAIL}\n  password: ${secrets.password}\n\nNothing here is real and nothing is sent. Press Ctrl+C to stop.`);
