// WhatsApp automation (keyword replies) on top of the automation engine. Inbound: the gateway (wa-crm) pushes each incoming message
// to POST /api/webhooks/whatsapp (see routes/waAutomationHook.ts); this file turns it into an AutoEvent, finds the client the number
// belongs to, and runs the matching dm_keyword automations. Outbound: a Sender that posts through the gateway exactly like the CRM proxy.
// Privacy: only the phone digits (sender_ref) reach automation_runs; the message text lives in memory only and is never logged.

import type { Env } from "../types";
import {
  deps, processEvent,
  type AutoEvent, type OutMessage, type RunResult, type SendResult, type Sender,
} from "./automation";
import { gatewayAccounts } from "./waAccounts";

/** Messages older than this arrived after a reconnect or were replayed: never answered (same rule as the gateway's greeting). */
export const MAX_AGE_SEC = 10 * 60;

/** A person's number as the gateway stores it: digits only. Groups (@g.us), broadcast lists, status and channels never match. */
const PHONE = /^\d{6,16}$/;
export const isPersonPhone = (v: unknown): v is string => typeof v === "string" && PHONE.test(v);

/** What the gateway posts for one stored incoming message. Extra fields are ignored. */
export type GatewayMessage = { account_id?: unknown; wa_id?: unknown; phone?: unknown; from_me?: unknown; body?: unknown; ts?: unknown; is_group?: unknown; chat_id?: unknown };

/** The AutoEvent for a gateway message, or null when it must not start anything (ours, group, broadcast, old, malformed). */
export function parseGatewayMessage(m: GatewayMessage, nowSec = Math.floor(Date.now() / 1000)): AutoEvent | null {
  if (!m || typeof m !== "object") return null;
  if (m.from_me === true || m.from_me === 1 || m.from_me === "1") return null;
  if (m.is_group) return null;
  if (typeof m.chat_id === "string" && /@(g\.us|broadcast|newsletter)$|^status@/.test(m.chat_id)) return null;
  const account = typeof m.account_id === "number" || typeof m.account_id === "string" ? String(m.account_id) : "";
  if (!/^\d+$/.test(account)) return null;
  const wa = typeof m.wa_id === "string" ? m.wa_id : "";
  if (!wa || wa.length > 200) return null;
  if (!isPersonPhone(m.phone)) return null;
  const ts = Number(m.ts);
  if (Number.isFinite(ts) && ts > 0 && nowSec - ts > MAX_AGE_SEC) return null;
  return { channel: "whatsapp", kind: "dm", account_id: account, external_id: `${account}:${wa}`, sender_ref: m.phone, text: typeof m.body === "string" ? m.body : undefined };
}

// ------------------------------------------------------------------ sender

/**
 * Sends through the gateway the same way the CRM proxy does (Bearer token, x-wa-account, POST /api/conversations/:phone). Only
 * plain text to a person's number. The gateway owns the daily limit for people who never wrote first; a keyword answer goes to
 * someone who just wrote, which the gateway treats as a reply, but if it still answers 429 daily_limit the run is skipped, not failed.
 * Errors are reduced to short codes; the gateway's message text is never kept.
 */
export function waSender(env: Env): Sender {
  return {
    async send(m: OutMessage): Promise<SendResult> {
      if (m.channel !== "whatsapp") return { ok: false, reason: "wrong_channel" };
      if (m.kind !== "dm") return { ok: false, reason: "unsupported" };
      const phone = m.recipient.userId;
      if (!isPersonPhone(phone) || !/^\d+$/.test(m.accountId)) return { ok: false, reason: "no_target" };
      const base = env.WA_GATEWAY_URL?.replace(/\/$/, "");
      if (!base || !env.WA_GATEWAY_TOKEN) return { ok: false, reason: "gateway_unconfigured" };
      const form = new FormData();
      form.set("text", m.text);
      try {
        const res = await fetch(`${base}/api/conversations/${phone}`, {
          method: "POST",
          headers: { authorization: `Bearer ${env.WA_GATEWAY_TOKEN}`, "x-wa-account": m.accountId, "x-platform-user": "automation" },
          body: form,
          signal: AbortSignal.timeout(25_000),
        });
        if (res.ok) return { ok: true };
        if (res.status === 429) return { ok: false, reason: "daily_limit" };
        if (res.status === 503) return { ok: false, reason: "wa_not_connected" };
        return { ok: false, reason: `gateway_${res.status}` };
      } catch { return { ok: false, reason: "network" }; }
    },
    async isFollowing() { return null; },
  };
}

/** Routes by channel: WhatsApp to the gateway sender, everything else to the sender it wraps (Meta). */
export function compositeSender(wa: Sender, other: Sender): Sender {
  return {
    send: (m) => (m.channel === "whatsapp" ? wa.send(m) : other.send(m)),
    isFollowing: (q) => (q.channel === "whatsapp" ? wa.isFollowing(q) : other.isFollowing(q)),
  };
}

const MARK = Symbol.for("musawara.waComposite");
/** Wraps deps.makeSender once so the engine's own callers can send on WhatsApp too. Safe to call repeatedly. */
export function installCompositeSender() {
  const cur: any = deps.makeSender;
  deps.waTargets = async (env, ev) => { const cid = await clientForNumber(env, ev.account_id); return cid ? [{ client_id: cid, page_id: null }] : []; };
  if (cur?.[MARK]) return;
  const wrapped: any = (env: Env) => compositeSender(waSender(env), cur(env));
  wrapped[MARK] = true;
  deps.makeSender = wrapped;
}

// ------------------------------------------------------------------ running

/** The platform client a gateway number is linked to (the same link the CRM uses), or null. */
export async function clientForNumber(env: Env, accountId: string): Promise<number | null> {
  const base = env.WA_GATEWAY_URL?.replace(/\/$/, "");
  if (!base || !env.WA_GATEWAY_TOKEN) return null;
  try {
    const acc = (await gatewayAccounts(base, env.WA_GATEWAY_TOKEN)).find((a) => String(a.id) === accountId);
    const cid = acc?.client_id == null ? NaN : Number(acc.client_id);
    return Number.isInteger(cid) && cid > 0 ? cid : null;
  } catch { return null; }
}

/**
 * Same job as processEvent for the WhatsApp channel (that function's target lookup has no WhatsApp branch): the client of the
 * number, its enabled dm_keyword automations that match, each run once per message (runAutomation's claim). Never throws.
 */
export async function processWaEvent(env: Env, sender: Sender, ev: AutoEvent, now = new Date()): Promise<RunResult[]> {
  installCompositeSender();
  return processEvent(env, sender, ev, now);
}

/** Constant-time compare of two secrets (length is folded into the result, never an early exit). */
export function secretOk(expected: string | undefined, given: string | undefined): boolean {
  if (!expected || !given) return false;
  const enc = new TextEncoder();
  const x = enc.encode(expected), y = enc.encode(given);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}
