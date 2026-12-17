// Meta webhook receiver (Instagram + Facebook Pages): public, but it only does anything for the correct verify token (GET) or a body
// signed with the app secret (POST, X-Hub-Signature-256). Always answers 200 quickly to a valid delivery; work runs after the reply.
// Nothing here logs tokens, signatures or message text.

import { Hono } from "hono";
import type { Env, Vars } from "../types";
import { deps, parseMetaWebhook, processEvent } from "../lib/automation";

const hook = new Hono<{ Bindings: Env; Variables: Vars }>();
const enc = new TextEncoder();

/** Constant-time string compare (length is not secret here: both sides are fixed-format). */
export function safeEqual(a: string, b: string): boolean {
  const x = enc.encode(a), y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export async function signatureOk(secret: string | undefined, header: string | undefined, body: string): Promise<boolean> {
  if (!secret || !header || !header.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(body)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  return safeEqual(hex, header.slice(7).toLowerCase());
}

// Subscription handshake: Meta calls GET with hub.mode, hub.verify_token and hub.challenge.
hook.get("/", (c) => {
  const expected = c.env.META_WEBHOOK_VERIFY_TOKEN;
  const token = c.req.query("hub.verify_token") ?? "";
  const challenge = c.req.query("hub.challenge");
  if (!expected || c.req.query("hub.mode") !== "subscribe" || !safeEqual(token, expected) || challenge === undefined) return c.text("Forbidden", 403);
  return c.text(challenge, 200);
});

hook.post("/", async (c) => {
  const raw = await c.req.text();
  if (!(await signatureOk(c.env.META_APP_SECRET, c.req.header("x-hub-signature-256"), raw))) return c.json({ error: "Unauthorized" }, 401);
  let payload: any = null;
  try { payload = JSON.parse(raw); } catch { return c.json({ ok: true }); }
  const work = (async () => {
    const sender = deps.makeSender(c.env);
    for (const ev of parseMetaWebhook(payload)) await processEvent(c.env, sender, ev);
  })().catch(() => {});
  try { c.executionCtx.waitUntil(work); } catch { await work; } // no execution context (tests): finish before answering
  return c.json({ ok: true });
});

export default hook;
