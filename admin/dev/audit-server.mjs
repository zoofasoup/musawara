// Local copy of the full team app with made-up data, for UI audits and screenshots.
//   node dev/audit-server.mjs           start (builds the data the first time)
//   node dev/audit-server.mjs --reset   throw the data away and start fresh
// Opens: http://localhost:5181/admin/  (Vite, hot reload) -> API on http://localhost:8797 (wrangler dev, local D1)
// Logins (test values from scripts/generate-seed.mjs, local only):
//   admin@musawara.id / musawara123     Owner
//   konten@musawara.test / client123    Content team member, only client Musafar
//   team@musafar.id / client123         Client (Viewer) of Musafar
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';

const admin = path.dirname(import.meta.dirname);
const dataDir = path.join(admin, '.wrangler', 'audit');
const d1 = path.join(dataDir, 'd1');
const wrangler = path.join(admin, 'node_modules', '.bin', 'wrangler');
const API_PORT = 8797;
const WEB_PORT = 5181;

if (process.argv.includes('--reset')) fs.rmSync(dataDir, { recursive: true, force: true });
fs.mkdirSync(dataDir, { recursive: true });
const seededMark = path.join(dataDir, 'seeded');

function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: admin, env: { ...process.env, CI: '1' }, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${path.basename(cmd)} ${args.join(' ')} failed\n${r.stdout}\n${r.stderr}`);
}
const d1Run = (...args) => run(wrangler, ['d1', ...args, '--local', '--persist-to', d1]);
const hash = (pw) => {
  const salt = crypto.randomBytes(16);
  return `pbkdf2$100000$${salt.toString('base64')}$${crypto.pbkdf2Sync(pw, salt, 100000, 32, 'sha256').toString('base64')}`;
};
const ymd = (offset) => new Date(Date.now() + 7 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);
const q = (s) => (s == null ? 'NULL' : `'${String(s).replace(/'/g, "''")}'`);

if (!fs.existsSync(seededMark)) {
  console.log('Making audit data...');
  d1Run('migrations', 'apply', 'musawara-ads');
  run(process.execPath, ['scripts/generate-seed.mjs', path.join(dataDir, 'seed.sql')]);
  d1Run('execute', 'musawara-ads', '--file', path.join(dataDir, 'seed.sql'));
  d1Run('execute', 'musawara-ads', '--file', 'dev/seed-dummy.sql');

  // Roles, a limited team member, and project-management data (projects, tasks, content cards).
  const s = [];
  s.push(`UPDATE users SET staff_role='owner' WHERE role='admin';`);
  s.push(`UPDATE users SET client_role='viewer' WHERE role='client';`);
  s.push(`INSERT INTO users (email,password_hash,name,role,staff_role) VALUES ('konten@musawara.test',${q(hash('client123'))},'Rina Konten','admin','content');`);
  s.push(`INSERT INTO users (email,password_hash,name,role,staff_role) VALUES ('ads@musawara.test',${q(hash('client123'))},'Dimas Ads','admin','ads');`);
  s.push(`INSERT INTO user_clients (user_id,client_id) SELECT id,1 FROM users WHERE email IN ('konten@musawara.test','ads@musawara.test');`);
  s.push(`INSERT OR IGNORE INTO account (id,accountId,providerId,userId,password,createdAt,updatedAt) SELECT 'legacy-'||id,CAST(id AS TEXT),'credential',CAST(id AS TEXT),password_hash,datetime('now'),datetime('now') FROM users;`);
  const projects = [
    [1, 'Umroh Ramadhan 2027', -20, 60],
    [1, 'Rebranding Instagram Musafar', -40, 5],
    [2, 'Launching Habi Madu Hitam', -10, 30],
    [900, 'Kampanye Desember', -5, 25],
  ];
  projects.forEach(([client, title, a, b], i) =>
    s.push(`INSERT INTO projects (id,client_id,title,start_date,end_date,owner_user_id,notes) VALUES (${i + 1},${client},${q(title)},'${ymd(a)}','${ymd(b)}',(SELECT id FROM users WHERE email='admin@musawara.id'),'Catatan proyek dummy.');`));
  const people = ["(SELECT id FROM users WHERE email='konten@musawara.test')", "(SELECT id FROM users WHERE email='ads@musawara.test')", "(SELECT id FROM users WHERE email='admin@musawara.id')", 'NULL'];
  const taskTitles = ['Brief kreatif', 'Riset kompetitor', 'Setup campaign Meta', 'Revisi copy iklan', 'Laporan mingguan', 'Foto produk', 'Script video UGC', 'Cek pixel & CAPI', 'Meeting client', 'Jadwal posting'];
  const statuses = ['todo', 'doing', 'review', 'done'];
  let t = 0;
  for (const [pi] of projects.entries()) {
    for (let k = 0; k < 8; k++, t++) {
      const client = projects[pi][0];
      s.push(`INSERT INTO tasks (client_id,title,status,due_date,project_id,owner_user_id) VALUES (${client},${q(taskTitles[t % taskTitles.length])},'${statuses[t % 4]}','${ymd((t % 9) - 3)}',${pi + 1},${people[t % 4]});`);
    }
  }
  s.push(`INSERT INTO tasks (client_id,title,status,due_date,owner_user_id) VALUES (1,'Task tanpa proyek','todo','${ymd(1)}',${people[0]});`);
  const stages = [['idea', 'Ideation'], ['drafting', 'Copywriting'], ['in_review', 'Review'], ['scheduled', 'Scheduled'], ['published', 'Posted']];
  const cardTitles = ['Tips memilih travel umroh', 'Testimoni jamaah', 'Behind the scene manasik', 'Promo early bird', 'FAQ visa', 'Reels doa safar', 'Carousel perlengkapan', 'Story countdown'];
  for (let c = 0; c < 16; c++) {
    const [stage, progress] = stages[c % 5];
    const client = c < 10 ? 1 : 2;
    const project = c < 6 ? 1 : c < 10 ? 2 : 3;
    s.push(`INSERT INTO content_plans (client_id,title,brief,kind,stage,progress,planned_date,owner_user_id,project_id) VALUES (${client},${q(cardTitles[c % 8] + ' #' + (c + 1))},'Brief dummy.','${['feed', 'carousel', 'reel', 'story'][c % 4]}','${stage}','${progress}','${ymd((c % 12) - 4)}',${people[c % 3]},${project});`);
  }
  fs.writeFileSync(path.join(dataDir, 'pm.sql'), s.join('\n'));
  d1Run('execute', 'musawara-ads', '--file', path.join(dataDir, 'pm.sql'));
  fs.writeFileSync(seededMark, new Date().toISOString());
}

const jwt = crypto.createHash('sha256').update('local-audit-only').digest('base64url');
const children = [];
const stop = (code = 0) => { for (const c of children) c.kill('SIGTERM'); process.exit(code); };
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
const api = spawn(wrangler, ['dev', '--compatibility-flags', 'nodejs_compat', '--port', String(API_PORT), '--ip', '127.0.0.1', '--persist-to', d1, '--var', `JWT_SECRET:${jwt}`, '--var', 'ADMIN_BOOTSTRAP_TOKEN:local-audit-only'], { cwd: admin, stdio: 'inherit' });
api.on('exit', (c) => { console.error(`wrangler stopped (${c})`); stop(1); });
children.push(api);

const { createServer } = await import(path.join(admin, 'node_modules', 'vite', 'dist', 'node', 'index.js'));
const web = await createServer({ root: admin, configFile: path.join(admin, 'vite.config.ts'), server: { port: WEB_PORT, strictPort: true, proxy: { '/api': `http://127.0.0.1:${API_PORT}` } } });
await web.listen();
console.log(`Audit app: http://localhost:${WEB_PORT}/admin/`);
