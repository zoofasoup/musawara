// Pretend WhatsApp for the demo. Same exports as the gateway's wa.js. "Sending" only writes to the demo database.
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { pathToFileURL } from 'node:url';

const { db, defaultAccountId, listAccountRows } = await import(pathToFileURL(path.join(process.env.WA_CRM_DIR, 'db.js')).href);

export const wa = new EventEmitter();
export class RecipientError extends Error {}

const since = Date.now();
const idOf = (id) => Number(id ?? defaultAccountId());
const state = () => ({ status: 'ready', qr: null, me: { phone: '6280000000001', name: 'Safar Cahaya Travel' }, error: null, since });

export const waStatus = () => state();
export const isReady = () => true;
export const accountState = (id) => ({ id: idOf(id), ...state() });
export const historyOf = () => ({ running: false, chats: 0, done: 0, added: 0, startedAt: null, finishedAt: null });
export const syncHistory = async (id) => historyOf(id);

const announce = (id) => setTimeout(() => wa.emit('status', { account_id: idOf(id), ...state() }), 100);
export const startClient = async (id) => announce(id);
export const startAll = () => listAccountRows().forEach((r) => announce(r.id));
export const addAccount = (id) => announce(id);
export const removeAccount = async () => {};
export const logout = async () => {};
export const stopAll = async () => {};
export const markSeen = async () => {};
export const profilePicture = async () => null;
export const downloadMedia = async () => null;

let seq = 0;
export async function sendTo(phone, text, media, accountId) {
  const account = idOf(accountId);
  const waId = `demo-out-${Date.now()}-${++seq}`;
  const type = media ? (/\.(jpe?g|png|webp|gif)$/i.test(media.name) ? 'image' : /\.(mp4|mov)$/i.test(media.name) ? 'video' : 'document') : null;
  db.prepare('INSERT INTO messages (account_id, wa_id, phone, from_me, body, media_type, media_name, ack, is_read, ts) VALUES (?,?,?,1,?,?,?,1,1,?)')
    .run(account, waId, phone, text ?? '', type, media?.name ?? null, Math.floor(Date.now() / 1000));
  // Ticks move like a real chat: delivered, then read.
  for (const [ms, ack] of [[1200, 2], [3500, 3]]) {
    setTimeout(() => {
      db.prepare('UPDATE messages SET ack = ? WHERE account_id = ? AND wa_id = ?').run(ack, account, waId);
      wa.emit('ack', { account_id: account, wa_id: waId, ack });
    }, ms).unref();
  }
  return waId;
}
