// WhatsApp gateway -> platform: one POST per incoming message. Public, but only a request carrying the shared secret in the
// x-wa-automation-secret header does anything (secret unset = 401). Answers 200 fast; the work runs after the reply.
// Nothing here logs the secret, the phone number or the message text.

import { Hono } from "hono";
import type { Env, Vars } from "../types";
import { deps } from "../lib/automation";
import { installCompositeSender, parseGatewayMessage, processWaEvent, secretOk, waSender } from "../lib/waAutomation";

const hook = new Hono<{ Bindings: Env; Variables: Vars }>();

hook.post("/", async (c) => {
  if (!secretOk(c.env.WA_AUTOMATION_SECRET, c.req.header("x-wa-automation-secret"))) return c.json({ error: "Unauthorized" }, 401);
  let body: any = null;
  try { body = await c.req.json(); } catch { return c.json({ ok: true, handled: 0 }); }
  const ev = parseGatewayMessage(body);
  if (!ev) return c.json({ ok: true, handled: 0 });
  installCompositeSender();
  const work = (async () => {
    // deps.makeSender is the composite (tests may replace it with a fake that handles whatsapp); fall back to the gateway sender.
    const sender = deps.makeSender(c.env) ?? waSender(c.env);
    await processWaEvent(c.env, sender, ev);
  })().catch(() => {});
  try { c.executionCtx.waitUntil(work); } catch { await work; } // no execution context (tests): finish before answering
  return c.json({ ok: true, handled: 1 });
});

export default hook;
