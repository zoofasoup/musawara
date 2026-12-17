// Automation engine (phase 1): DM-style automations fed by the Meta webhook (comment to DM, story mention, story reply, live comment,
// DM keyword). The decision logic is pure and tested (parseMetaWebhook, matchTrigger, planActions, limits, validators); the database
// part claims each platform event once (dedupe), applies the daily limit and then hands the planned messages to a Sender. The real
// sender (Meta Graph) only runs when a token AND the needed permission exist; otherwise the run is recorded as skipped / no_permission.
// Privacy: only platform-scoped ids are kept (sender_ref). Message text is used in memory and never stored or logged.

import type { Env } from "../types";
import { getMetaToken, META_API_VERSION, metaGet } from "./meta";

export const CHANNELS = ["instagram", "facebook", "whatsapp"] as const;
export type Channel = (typeof CHANNELS)[number];
export const TRIGGER_TYPES = ["comment_keyword", "story_mention", "story_reply", "live_comment", "dm_keyword", "new_follower_ask"] as const;
export type TriggerType = (typeof TRIGGER_TYPES)[number];
export const STEP_TYPES = ["send_dm", "send_link", "ask_follow", "public_reply"] as const;

export type Trigger = { keywords: string[]; match: "contains" | "exact"; media_ids?: string[] };
export type Step =
  | { type: "send_dm"; text: string }
  | { type: "send_link"; url: string; text?: string }
  | { type: "ask_follow"; text: string }
  | { type: "public_reply"; text: string };
export type Actions = { steps: Step[] };

export type Automation = {
  id: number;
  client_id: number;
  name: string;
  channel: Channel;
  trigger_type: TriggerType;
  trigger: Trigger;
  actions: Actions;
  enabled: boolean;
  daily_limit: number;
};

/** One thing that happened on a platform, reduced to what an automation needs. `text` lives in memory only. */
export type AutoEvent = {
  channel: Channel;
  kind: "comment" | "live_comment" | "story_mention" | "story_reply" | "dm";
  /** The Instagram account id or Facebook Page id the webhook entry belongs to (maps to a client's connected account). */
  account_id: string;
  /** The platform's id for this comment / message: the dedupe key. */
  external_id: string;
  /** Platform-scoped id of the person (IGSID / PSID / commenter id). */
  sender_ref: string;
  text?: string;
  media_id?: string;
  comment_id?: string;
};

/** Which automation trigger types an event kind can fire. A new_follower_ask starts from someone's first DM. */
export const TRIGGERS_FOR_KIND: Record<AutoEvent["kind"], TriggerType[]> = {
  comment: ["comment_keyword"],
  live_comment: ["live_comment"],
  story_mention: ["story_mention"],
  story_reply: ["story_reply"],
  dm: ["dm_keyword", "new_follower_ask"],
};

// ------------------------------------------------------------------ matching

const norm = (s: string) =>
  s.normalize("NFKC").toLowerCase().replace(/[\p{P}\p{S}]+/gu, " ").replace(/\s+/g, " ").trim();

export function matchTrigger(event: AutoEvent, a: Automation): boolean {
  if (!a.enabled) return false;
  if (a.channel !== event.channel) return false;
  if (!TRIGGERS_FOR_KIND[event.kind].includes(a.trigger_type)) return false;
  // never answer ourselves (our own public reply comes back as a comment from the account)
  if (!event.sender_ref || event.sender_ref === event.account_id) return false;
  const ids = a.trigger.media_ids;
  if (ids && ids.length > 0 && (!event.media_id || !ids.includes(event.media_id))) return false;
  const words = a.trigger.keywords.map(norm).filter(Boolean);
  if (words.length === 0) return a.trigger_type !== "comment_keyword" && a.trigger_type !== "dm_keyword";
  const text = norm(event.text ?? "");
  if (!text) return false;
  return a.trigger.match === "exact" ? words.some((w) => text === w) : words.some((w) => ` ${text} `.includes(` ${w} `) || text.includes(w));
}

// ------------------------------------------------------------------ planning

export type Recipient = { commentId?: string; userId?: string };
export type Planned =
  | { kind: "dm"; text: string; recipient: Recipient }
  | { kind: "gate"; text: string; recipient: Recipient }
  | { kind: "public_reply"; text: string; commentId: string };

/**
 * The steps to carry out, in the configured order. In a comment context the first message goes as a private reply to the comment (the
 * only way to DM someone who has never written to the account); later ones go to the person's id. public_reply needs a comment.
 */
export function planActions(a: Automation, event: AutoEvent): Planned[] {
  const out: Planned[] = [];
  let first = true;
  const recipient = (): Recipient => {
    const r: Recipient = first && event.comment_id && (event.kind === "comment" || event.kind === "live_comment") ? { commentId: event.comment_id } : { userId: event.sender_ref };
    first = false;
    return r;
  };
  for (const s of a.actions.steps) {
    if (s.type === "public_reply") {
      if (event.comment_id && event.kind === "comment") out.push({ kind: "public_reply", text: s.text, commentId: event.comment_id });
    } else if (s.type === "send_dm") out.push({ kind: "dm", text: s.text, recipient: recipient() });
    else if (s.type === "send_link") out.push({ kind: "dm", text: [s.text, s.url].filter(Boolean).join("\n"), recipient: recipient() });
    else if (s.type === "ask_follow") out.push({ kind: "gate", text: s.text, recipient: recipient() });
  }
  return out;
}

// ------------------------------------------------------------------ daily limit

const JAKARTA_MS = 7 * 3600_000;
/** Start of the current Jakarta day as SQLite UTC text, to compare with created_at. */
export function dayStartUtc(now: Date): string {
  const local = now.getTime() + JAKARTA_MS;
  const midnight = local - (((local % 86_400_000) + 86_400_000) % 86_400_000);
  return new Date(midnight - JAKARTA_MS).toISOString().slice(0, 19).replace("T", " ");
}
export const limitReached = (sentToday: number, limit: number) => sentToday >= Math.max(0, limit);

// ------------------------------------------------------------------ validation (used by the admin routes)

type Ok<T> = { ok: true; value: T };
type Bad = { ok: false; error: string };
const str = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim().length > 0 && v.trim().length <= max ? v.trim() : null);

/** Which channel can run which trigger. WhatsApp keyword flows come later; the shape is accepted so rows can be stored. */
export const CHANNEL_TRIGGERS: Record<Channel, TriggerType[]> = {
  instagram: [...TRIGGER_TYPES],
  facebook: ["comment_keyword", "dm_keyword", "new_follower_ask"],
  whatsapp: ["dm_keyword"],
};

export function validateTrigger(type: TriggerType, input: unknown): Ok<Trigger> | Bad {
  const b: any = input && typeof input === "object" ? input : {};
  const raw = b.keywords === undefined ? [] : b.keywords;
  if (!Array.isArray(raw) || raw.length > 20) return { ok: false, error: "keywords must be a list of at most 20 words" };
  const keywords: string[] = [];
  for (const k of raw) {
    const s = str(k, 60);
    if (!s) return { ok: false, error: "Each keyword must be 1 to 60 characters" };
    if (!keywords.includes(s)) keywords.push(s);
  }
  if (keywords.length === 0 && (type === "comment_keyword" || type === "dm_keyword")) return { ok: false, error: "Add at least one keyword" };
  const match = b.match === undefined ? "contains" : b.match;
  if (match !== "contains" && match !== "exact") return { ok: false, error: "match must be contains or exact" };
  const value: Trigger = { keywords, match };
  if (b.media_ids !== undefined) {
    if (!Array.isArray(b.media_ids) || b.media_ids.length > 20) return { ok: false, error: "media_ids must be a list of at most 20 ids" };
    const ids = b.media_ids.map((m: unknown) => str(m, 64));
    if (ids.some((m: string | null) => !m || !/^[\w.-]+$/.test(m))) return { ok: false, error: "A media id looks wrong" };
    if (ids.length) value.media_ids = ids as string[];
  }
  return { ok: true, value };
}

export function validateActions(channel: Channel, type: TriggerType, input: unknown): Ok<Actions> | Bad {
  const steps: unknown = (input as any)?.steps;
  if (!Array.isArray(steps) || steps.length === 0 || steps.length > 6) return { ok: false, error: "Give 1 to 6 steps" };
  const out: Step[] = [];
  for (const s of steps as any[]) {
    if (s?.type === "send_dm") {
      const text = str(s.text, 1000);
      if (!text) return { ok: false, error: "A message needs text (up to 1000 characters)" };
      out.push({ type: "send_dm", text });
    } else if (s?.type === "send_link") {
      const url = str(s.url, 500);
      let ok = false;
      try { ok = !!url && new URL(url).protocol === "https:"; } catch { ok = false; }
      if (!ok) return { ok: false, error: "A link must be a full https address" };
      const text = s.text === undefined || s.text === "" ? undefined : str(s.text, 500);
      if (s.text !== undefined && s.text !== "" && !text) return { ok: false, error: "The text next to a link is up to 500 characters" };
      out.push(text ? { type: "send_link", url: url!, text } : { type: "send_link", url: url! });
    } else if (s?.type === "ask_follow") {
      const text = str(s.text, 500);
      if (!text) return { ok: false, error: "The follow request needs text (up to 500 characters)" };
      if (channel !== "instagram") return { ok: false, error: "Ask to follow works on Instagram only" };
      out.push({ type: "ask_follow", text });
    } else if (s?.type === "public_reply") {
      const text = str(s.text, 300);
      if (!text) return { ok: false, error: "A public reply needs text (up to 300 characters)" };
      if (type !== "comment_keyword") return { ok: false, error: "A public reply only works on a comment trigger" };
      out.push({ type: "public_reply", text });
    } else return { ok: false, error: "Unknown step type" };
  }
  return { ok: true, value: { steps: out } };
}

export function validateShape(channel: unknown, type: unknown): Ok<{ channel: Channel; type: TriggerType }> | Bad {
  if (!(CHANNELS as readonly unknown[]).includes(channel)) return { ok: false, error: "channel must be instagram, facebook or whatsapp" };
  if (!(TRIGGER_TYPES as readonly unknown[]).includes(type)) return { ok: false, error: "Unknown trigger type" };
  if (!CHANNEL_TRIGGERS[channel as Channel].includes(type as TriggerType)) return { ok: false, error: "That trigger does not exist on this channel" };
  return { ok: true, value: { channel: channel as Channel, type: type as TriggerType } };
}

/** A database row as the engine uses it. Unreadable JSON gives an automation that matches nothing rather than an error. */
export function parseAutomation(row: any): Automation {
  const j = (s: unknown, fallback: any) => { try { const v = JSON.parse(String(s)); return v && typeof v === "object" ? v : fallback; } catch { return fallback; } };
  const t = j(row.trigger_json, {});
  const a = j(row.action_json, {});
  return {
    id: row.id, client_id: row.client_id, name: row.name, channel: row.channel, trigger_type: row.trigger_type,
    trigger: { keywords: Array.isArray(t.keywords) ? t.keywords.filter((k: unknown) => typeof k === "string") : [], match: t.match === "exact" ? "exact" : "contains", ...(Array.isArray(t.media_ids) ? { media_ids: t.media_ids.map(String) } : {}) },
    actions: { steps: Array.isArray(a.steps) ? a.steps : [] },
    enabled: !!row.enabled, daily_limit: Number.isFinite(row.daily_limit) ? row.daily_limit : 200,
  };
}

// ------------------------------------------------------------------ the Meta webhook payload

const s = (v: unknown): string | null => (typeof v === "string" && v ? v : typeof v === "number" ? String(v) : null);

/**
 * Turns a Meta webhook body (object "instagram" or "page") into events. Tolerant: anything it does not recognise is dropped.
 * Echoes (our own sent messages) and events from the account itself are left out here so they can never start a loop.
 */
export function parseMetaWebhook(payload: any): AutoEvent[] {
  const channel: Channel | null = payload?.object === "instagram" ? "instagram" : payload?.object === "page" ? "facebook" : null;
  if (!channel || !Array.isArray(payload.entry)) return [];
  const out: AutoEvent[] = [];
  for (const entry of payload.entry) {
    const account = s(entry?.id);
    if (!account) continue;
    for (const ch of Array.isArray(entry.changes) ? entry.changes : []) {
      const v = ch?.value;
      if (!v || typeof v !== "object") continue;
      if (channel === "instagram" && (ch.field === "comments" || ch.field === "live_comments")) {
        const id = s(v.id), from = s(v.from?.id);
        if (!id || !from || from === account) continue;
        out.push({ channel, kind: ch.field === "comments" ? "comment" : "live_comment", account_id: account, external_id: id, sender_ref: from, text: typeof v.text === "string" ? v.text : undefined, media_id: s(v.media?.id) ?? undefined, comment_id: id });
      } else if (channel === "facebook" && ch.field === "feed" && v.item === "comment" && v.verb === "add") {
        const id = s(v.comment_id), from = s(v.from?.id);
        if (!id || !from || from === account) continue;
        out.push({ channel, kind: "comment", account_id: account, external_id: id, sender_ref: from, text: typeof v.message === "string" ? v.message : undefined, media_id: s(v.post_id) ?? undefined, comment_id: id });
      }
    }
    for (const m of Array.isArray(entry.messaging) ? entry.messaging : []) {
      const msg = m?.message;
      const from = s(m?.sender?.id), mid = s(msg?.mid);
      if (!msg || msg.is_echo || !from || !mid || from === account) continue;
      const attachments: any[] = Array.isArray(msg.attachments) ? msg.attachments : [];
      const base = { channel, account_id: account, external_id: mid, sender_ref: from };
      if (attachments.some((a) => a?.type === "story_mention")) out.push({ ...base, kind: "story_mention" });
      else if (msg.reply_to?.story) out.push({ ...base, kind: "story_reply", text: typeof msg.text === "string" ? msg.text : undefined, media_id: s(msg.reply_to.story.id) ?? undefined });
      else if (typeof msg.text === "string") out.push({ ...base, kind: "dm", text: msg.text });
    }
  }
  return out;
}

// ------------------------------------------------------------------ sending

export type OutMessage = {
  channel: Channel;
  accountId: string;
  pageId: string | null;
  kind: "dm" | "public_reply";
  text: string;
  recipient: Recipient;
};
export type SendResult = { ok: true } | { ok: false; reason: string };
export type FollowQuery = { channel: Channel; accountId: string; pageId: string | null; userId: string };

export interface Sender {
  send(m: OutMessage): Promise<SendResult>;
  /** true / false when Meta says, null when it cannot be known. */
  isFollowing(q: FollowQuery): Promise<boolean | null>;
}

/** For tests: records what would be sent. `failWith` makes every send fail with that reason; `follows` answers the follow check. */
export class FakeSender implements Sender {
  sent: OutMessage[] = [];
  failWith: string | null = null;
  follows: boolean | null = true;
  async send(m: OutMessage): Promise<SendResult> {
    if (this.failWith) return { ok: false, reason: this.failWith };
    this.sent.push(m);
    return { ok: true };
  }
  async isFollowing(): Promise<boolean | null> { return this.follows; }
}

const GRAPH = `https://graph.facebook.com/${META_API_VERSION}`;
const NEEDS: Record<"dm" | "public_reply", Record<"instagram" | "facebook", string>> = {
  dm: { instagram: "instagram_manage_messages", facebook: "pages_messaging" },
  public_reply: { instagram: "instagram_manage_comments", facebook: "pages_manage_engagement" },
};

/**
 * The real sender. It does nothing unless a Meta token exists, that token's Page can be found, and the permission for the action is
 * granted: in every other case it answers no_permission and the run is recorded as skipped. Not exercised against real Meta yet
 * (needs the App Review permissions, see the handoff). Errors are reduced to "meta_<code>": Meta's message text is never kept.
 */
export function metaSender(env: Env): Sender {
  let granted: Set<string> | null = null;
  const pageTokens = new Map<string, string | null>();

  const permissions = async () => {
    if (granted) return granted;
    try {
      const res = await metaGet(env, "me/permissions", {}, 0);
      granted = new Set((res.data ?? []).filter((p: any) => p.status === "granted").map((p: any) => p.permission));
    } catch { granted = new Set(); }
    return granted;
  };
  const pageToken = async (pageId: string | null) => {
    if (!pageId) return null;
    if (pageTokens.has(pageId)) return pageTokens.get(pageId)!;
    let tok: string | null = null;
    try {
      const res = await metaGet(env, "me/accounts", { fields: "id,access_token", limit: "100" }, 0);
      tok = (res.data ?? []).find((p: any) => p.id === pageId)?.access_token ?? null;
    } catch { tok = null; }
    pageTokens.set(pageId, tok);
    return tok;
  };
  const prepare = async (channel: Channel, pageId: string | null, kind: "dm" | "public_reply") => {
    if (channel === "whatsapp" || !(await getMetaToken(env))) return null;
    if (!(await permissions()).has(NEEDS[kind][channel])) return null;
    return pageToken(pageId);
  };
  const post = async (path: string, token: string, body: unknown): Promise<SendResult> => {
    try {
      const res = await fetch(`${GRAPH}/${path}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
      if (res.ok) return { ok: true };
      const j: any = await res.json().catch(() => ({}));
      return { ok: false, reason: `meta_${Number.isInteger(j?.error?.code) ? j.error.code : res.status}` };
    } catch { return { ok: false, reason: "network" }; }
  };

  return {
    async send(m) {
      const token = await prepare(m.channel, m.pageId, m.kind);
      if (!token) return { ok: false, reason: "no_permission" };
      if (m.kind === "public_reply") {
        if (!m.recipient.commentId) return { ok: false, reason: "no_target" };
        return post(m.channel === "instagram" ? `${m.recipient.commentId}/replies` : `${m.recipient.commentId}/comments`, token, { message: m.text });
      }
      const to = m.recipient.commentId ? { comment_id: m.recipient.commentId } : m.recipient.userId ? { id: m.recipient.userId } : null;
      if (!to) return { ok: false, reason: "no_target" };
      return post(`${m.pageId}/messages`, token, { recipient: to, message: { text: m.text }, messaging_type: "RESPONSE" });
    },
    async isFollowing(q) {
      if (q.channel !== "instagram") return null;
      const token = await prepare(q.channel, q.pageId, "dm");
      if (!token) return null;
      try {
        const res = await fetch(`${GRAPH}/${encodeURIComponent(q.userId)}?fields=is_user_follow_business`, { headers: { authorization: `Bearer ${token}` } });
        const j: any = await res.json().catch(() => ({}));
        return typeof j?.is_user_follow_business === "boolean" ? j.is_user_follow_business : null;
      } catch { return null; }
    },
  };
}

/** Tests replace makeSender; production uses the real one. */
export const deps: { makeSender: (env: Env) => Sender; waTargets?: (env: Env, ev: AutoEvent) => Promise<Array<{ client_id: number; page_id: string | null }>> } = { makeSender: metaSender };

// ------------------------------------------------------------------ running

export type RunResult = { status: "sent" | "skipped" | "failed"; reason: string | null; duplicate: boolean };

/** A flow that stopped after its first message and waits for the person to write back (table automation_pending). */
export type PendingRow = { id: number; automation_id: number; sender_ref: string; next_step: number; asks: number; page_id: string | null };

/** Meta's messaging window after a person writes to the account. */
export const PENDING_TTL_MS = 24 * 3600_000;
/** An ask_follow is sent at most this many times to one person in one flow (the first ask plus one repeat). */
export const MAX_ASKS = 2;

const sqlTime = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ");
const isDmStep = (s: Step) => s.type !== "public_reply";

type Flow = { status: RunResult["status"]; reason: string | null; pending: { next_step: number; asks: number } | null };

/**
 * Carries out steps[start..]. In a comment context the first message goes as the private reply to the comment (Meta allows ONE per
 * comment); when more messages follow, we stop there and ask the caller to remember where (pending). Public replies use the comment
 * and not the DM channel, so they always run at once, wherever they sit in the list. An ask_follow that finds the person not
 * following sends the ask and waits too; `asks` is how many times the ask at `start` was already sent (resuming only).
 */
async function execSteps(sender: Sender, a: Automation, ev: AutoEvent, pageId: string | null, start: number, asks: number): Promise<Flow> {
  const steps = a.actions.steps;
  const base = { channel: ev.channel, accountId: ev.account_id, pageId };
  const inComment = !!ev.comment_id && (ev.kind === "comment" || ev.kind === "live_comment");
  let usedPrivate = false, delivered = 0;
  let waiting: { next_step: number; asks: number; reason: string } | null = null;
  const nextDm = (from: number) => { for (let j = from; j < steps.length; j++) if (isDmStep(steps[j])) return j; return -1; };
  const fail = (reason: string): Flow => ({ status: reason === "no_permission" && delivered === 0 ? "skipped" : "failed", reason, pending: null });

  for (let i = start; i < steps.length; i++) {
    const s = steps[i];
    if (s.type === "public_reply") {
      if (!(ev.comment_id && ev.kind === "comment")) continue;
      const r = await sender.send({ ...base, kind: "public_reply", text: s.text, recipient: { commentId: ev.comment_id } });
      if (!r.ok) return fail(r.reason);
      delivered++;
      continue;
    }
    if (waiting) continue; // already stopped for a reply: only public replies still run
    let text: string;
    if (s.type === "ask_follow") {
      if ((await sender.isFollowing({ ...base, userId: ev.sender_ref })) === true) continue;
      if (i === start && asks >= MAX_ASKS) return { status: "skipped", reason: "follow_declined", pending: null };
      text = s.text;
    } else text = s.type === "send_link" ? [s.text, s.url].filter(Boolean).join("\n") : s.text;

    const viaComment = inComment && !usedPrivate;
    const r = await sender.send({ ...base, kind: "dm", text, recipient: viaComment ? { commentId: ev.comment_id } : { userId: ev.sender_ref } });
    if (!r.ok) return fail(r.reason);
    delivered++;
    if (viaComment) usedPrivate = true;
    const more = nextDm(i + 1);
    if (s.type === "ask_follow") {
      // the ask is the last thing sent for now; resume AT the ask (follow state is checked again)
      waiting = { next_step: i, asks: (i === start ? asks : 0) + 1, reason: "awaiting_follow" };
      if (more < 0) { waiting = { ...waiting, next_step: -1 }; } // nothing after it: nothing to continue
    } else if (viaComment && more >= 0) waiting = { next_step: more, asks: 0, reason: "waiting_reply" };
  }
  if (waiting) return { status: "sent", reason: waiting.reason, pending: waiting.next_step >= 0 ? { next_step: waiting.next_step, asks: waiting.asks } : null };
  return delivered > 0 ? { status: "sent", reason: null, pending: null } : { status: "skipped", reason: "no_actions", pending: null };
}

async function storePending(db: D1Database, a: Automation, ev: AutoEvent, pageId: string | null, p: { next_step: number; asks: number }, now: Date) {
  await db.prepare("INSERT OR REPLACE INTO automation_pending (automation_id, sender_ref, next_step, asks, page_id, created_at, expires_at) VALUES (?,?,?,?,?,?,?)")
    .bind(a.id, ev.sender_ref, p.next_step, p.asks, pageId, sqlTime(now), sqlTime(new Date(now.getTime() + PENDING_TTL_MS))).run();
}

/**
 * One automation, one event. The run row is claimed first (UNIQUE per automation + event id), so a retry from Meta or a second
 * delivery never sends twice, even if the first attempt died halfway (at most once is the safe side for messages to people).
 * A comment run with more messages after the private reply (or a waiting ask_follow) sends the first one only, stores a pending row
 * and finishes as sent / waiting_reply (or awaiting_follow); processEvent picks it up when the person writes back.
 */
export async function runAutomation(db: D1Database, sender: Sender, a: Automation, ev: AutoEvent, pageId: string | null, now = new Date()): Promise<RunResult> {
  const claim = await db.prepare("INSERT OR IGNORE INTO automation_runs (automation_id, external_event_id, sender_ref, status, reason) VALUES (?,?,?,'skipped','processing')")
    .bind(a.id, ev.external_id, ev.sender_ref).run();
  if (!claim.meta.changes) return { status: "skipped", reason: "duplicate", duplicate: true };
  const finish = async (status: RunResult["status"], reason: string | null): Promise<RunResult> => {
    await db.prepare("UPDATE automation_runs SET status=?, reason=? WHERE automation_id=? AND external_event_id=?").bind(status, reason, a.id, ev.external_id).run();
    return { status, reason, duplicate: false };
  };

  const sent = await db.prepare("SELECT COUNT(*) n FROM automation_runs WHERE automation_id=? AND status='sent' AND created_at>=?").bind(a.id, dayStartUtc(now)).first<{ n: number }>();
  if (limitReached(sent?.n ?? 0, a.daily_limit)) return finish("skipped", "daily_limit");

  if (a.actions.steps.length === 0) return finish("skipped", "no_actions");
  // a fresh run for this person replaces whatever this automation was still waiting on
  await db.prepare("DELETE FROM automation_pending WHERE automation_id=? AND sender_ref=?").bind(a.id, ev.sender_ref).run();
  const flow = await execSteps(sender, a, ev, pageId, 0, 0);
  if (flow.pending) await storePending(db, a, ev, pageId, flow.pending, now);
  return finish(flow.status, flow.reason);
}

/**
 * The person wrote back: continue a waiting flow from its stored step. The run is claimed on the DM's id (dedupe, counts in the daily
 * limit like any run) and the pending row is taken by deleting it, so two deliveries cannot both continue it. The new run is marked
 * continued. An ask_follow that is still not followed is repeated once (asks counts), then the flow ends as follow_declined.
 */
export async function continuePending(db: D1Database, sender: Sender, a: Automation, p: PendingRow, ev: AutoEvent, fallbackPageId: string | null, now = new Date()): Promise<RunResult> {
  const claim = await db.prepare("INSERT OR IGNORE INTO automation_runs (automation_id, external_event_id, sender_ref, status, reason, continued) VALUES (?,?,?,'skipped','processing',1)")
    .bind(a.id, ev.external_id, ev.sender_ref).run();
  if (!claim.meta.changes) return { status: "skipped", reason: "duplicate", duplicate: true };
  const finish = async (status: RunResult["status"], reason: string | null): Promise<RunResult> => {
    await db.prepare("UPDATE automation_runs SET status=?, reason=? WHERE automation_id=? AND external_event_id=?").bind(status, reason, a.id, ev.external_id).run();
    return { status, reason, duplicate: false };
  };
  const sent = await db.prepare("SELECT COUNT(*) n FROM automation_runs WHERE automation_id=? AND status='sent' AND created_at>=?").bind(a.id, dayStartUtc(now)).first<{ n: number }>();
  if (limitReached(sent?.n ?? 0, a.daily_limit)) return finish("skipped", "daily_limit"); // the pending row stays until it expires
  const taken = await db.prepare("DELETE FROM automation_pending WHERE id=?").bind(p.id).run();
  if (!taken.meta.changes) return finish("skipped", "no_pending");
  const pageId = p.page_id ?? fallbackPageId;
  const flow = await execSteps(sender, a, { ...ev, comment_id: undefined }, pageId, p.next_step, p.asks);
  if (flow.pending) await storePending(db, a, ev, pageId, flow.pending, now);
  return finish(flow.status, flow.status === "sent" && !flow.reason ? "continued" : flow.reason);
}

/** The clients (and the Page that owns the account) an event belongs to: channels first, then the organic Instagram accounts. */
export async function targetsFor(db: D1Database, ev: AutoEvent): Promise<Array<{ client_id: number; page_id: string | null }>> {
  if (ev.channel === "whatsapp") return [];
  const rows = (await db.prepare("SELECT client_id, page_id FROM channels WHERE status='active' AND platform=? AND external_id=?").bind(ev.channel, ev.account_id).all<{ client_id: number; page_id: string | null }>()).results;
  if (ev.channel === "instagram") {
    const org = (await db.prepare("SELECT client_id, page_id FROM organic_accounts WHERE ig_user_id=?").bind(ev.account_id).all<{ client_id: number; page_id: string | null }>()).results;
    for (const o of org) {
      const have = rows.find((r) => r.client_id === o.client_id);
      if (!have) rows.push(o);
      else if (!have.page_id && o.page_id) have.page_id = o.page_id;
    }
  }
  return rows;
}

/**
 * Everything for one event: find the clients, their enabled matching automations, and run each. Never throws (the webhook must answer 200).
 * A DM from someone with a live pending row first continues those flows. Rule for the same DM: it does NOT start fresh flows that
 * need no keyword (new_follower_ask, keyword-less); only dm_keyword automations whose keywords match it still fire. The same holds for
 * a redelivery of that DM (its run is marked continued), so duplicates stay silent.
 */
export async function processEvent(env: Env, sender: Sender, ev: AutoEvent, now = new Date()): Promise<RunResult[]> {
  const results: RunResult[] = [];
  try {
    const targets = ev.channel === "whatsapp" ? (deps.waTargets ? await deps.waTargets(env, ev) : []) : await targetsFor(env.DB, ev);
    if (targets.length === 0) return results;
    const ids = targets.map((t) => t.client_id);
    const pageFor = (clientId: number) => targets.find((t) => t.client_id === clientId)?.page_id ?? null;
    const continuedIds = new Set<number>();
    let consumed = false;
    if (ev.kind === "dm") {
      const nowTxt = sqlTime(now);
      await env.DB.prepare("DELETE FROM automation_pending WHERE expires_at <= ?").bind(nowTxt).run();
      const pend = (await env.DB.prepare(
        `SELECT p.id pid, p.automation_id, p.sender_ref, p.next_step, p.asks, p.page_id, a.*
           FROM automation_pending p JOIN automations a ON a.id = p.automation_id
          WHERE p.sender_ref=? AND p.expires_at > ? AND a.enabled=1 AND a.channel=? AND a.client_id IN (${ids.map(() => "?").join(",")}) ORDER BY a.id`
      ).bind(ev.sender_ref, nowTxt, ev.channel, ...ids).all<any>()).results;
      for (const row of pend) {
        const a = parseAutomation(row);
        continuedIds.add(a.id);
        const p: PendingRow = { id: row.pid, automation_id: row.automation_id, sender_ref: row.sender_ref, next_step: row.next_step, asks: row.asks, page_id: row.page_id };
        try { results.push(await continuePending(env.DB, sender, a, p, ev, pageFor(a.client_id), now)); }
        catch { results.push({ status: "failed", reason: "error", duplicate: false }); }
      }
      consumed = continuedIds.size > 0 ||
        !!(await env.DB.prepare("SELECT 1 x FROM automation_runs WHERE external_event_id=? AND sender_ref=? AND continued=1 LIMIT 1").bind(ev.external_id, ev.sender_ref).first());
    }
    const types = TRIGGERS_FOR_KIND[ev.kind];
    const rows = (await env.DB.prepare(
      `SELECT * FROM automations WHERE enabled=1 AND channel=? AND client_id IN (${ids.map(() => "?").join(",")}) AND trigger_type IN (${types.map(() => "?").join(",")}) ORDER BY id`
    ).bind(ev.channel, ...ids, ...types).all<any>()).results;
    for (const row of rows) {
      const a = parseAutomation(row);
      if (continuedIds.has(a.id)) continue;
      if (consumed && a.trigger.keywords.length === 0) continue;
      if (!matchTrigger(ev, a)) continue;
      try { results.push(await runAutomation(env.DB, sender, a, ev, pageFor(a.client_id), now)); }
      catch { results.push({ status: "failed", reason: "error", duplicate: false }); }
    }
  } catch {
    // swallow: a bad event must not turn into a retry storm from Meta
  }
  return results;
}
