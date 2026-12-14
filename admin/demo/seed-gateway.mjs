// Fills a brand-new demo gateway database with invented chats, contacts and templates.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { AD, BUSINESS, CHATS, PEOPLE, TEMPLATES, phone } from './data.mjs';

const { db, tx, upsertContact } = await import(pathToFileURL(path.join(process.env.WA_CRM_DIR, 'db.js')).href);
const now = Math.floor(Date.now() / 1000);

tx(() => {
  db.prepare("UPDATE accounts SET name = ?, client_id = '1' WHERE id = 1").run(BUSINESS);
  PEOPLE.forEach(([name, tags], i) => upsertContact({ phone: phone(i), name, tags }, 'merge', 1));

  const msg = db.prepare('INSERT INTO messages (account_id, wa_id, phone, from_me, body, ack, is_read, ts, ad_json) VALUES (1,?,?,?,?,?,?,?,?)');
  for (const [person, minutesAgo, unread, lines] of CHATS) {
    lines.forEach(([fromMe, body], i) => {
      const ts = now - minutesAgo * 60 - (lines.length - 1 - i) * 150;
      const isRead = fromMe || i < lines.length - unread ? 1 : 0;
      const ad = i === 0 && !fromMe && PEOPLE[person][1].includes('iklan') ? JSON.stringify(AD) : null;
      msg.run(`demo-${person}-${i}`, phone(person), fromMe, body, fromMe ? 3 : 0, isRead, ts, ad);
    });
  }

  const tpl = db.prepare('INSERT INTO templates (account_id, name, category, body, use_count) VALUES (1,?,?,?,?)');
  TEMPLATES.forEach(([name, category, body], i) => tpl.run(name, category, body, TEMPLATES.length - i));

  // One finished broadcast, so the history is not empty.
  const text = 'Assalamualaikum {nama}, pendaftaran umroh Maret sudah dibuka.';
  const campaign = Number(db.prepare("INSERT INTO campaigns (account_id, name, template, delay_min, delay_max, status, created_at) VALUES (1,'Info keberangkatan Maret',?,20,40,'done',?)").run(text, now - 3 * 86400).lastInsertRowid);
  const item = db.prepare("INSERT INTO campaign_items (account_id, campaign_id, phone, name, status, text, sent_at) VALUES (1,?,?,?,'sent',?,?)");
  PEOPLE.forEach(([name, tags], i) => {
    if (tags.includes('alumni') || tags.includes('pameran')) item.run(campaign, phone(i), name, text.replace('{nama}', name), now - 3 * 86400 + i * 30);
  });
});
