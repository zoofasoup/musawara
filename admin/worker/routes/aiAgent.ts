// The AI agent of a WhatsApp number: its mode and switches, and the assistant chats used to change it. Step 1 is storage only; the reply
// of the assistant is a fixed line until the brain exists. Same rules as the pipeline: ?account=<gateway number id> is required and must be
// a number the caller may use. Changing the agent is Owner work; reading it and using the assistant chats is for everyone with CRM access.

import { Hono } from "hono";
import type { Env, Vars } from "../types";
import { requirePerm } from "../middleware";
import { acct, crmAccount } from "../lib/crmGuard";
import { TEMPLATES, cleanFlow, fromTemplate, parseFlow } from "../../shared/aiFlow";

const ai = new Hono<{ Bindings: Env; Variables: Vars }>();
ai.use("*", requirePerm("crm"), crmAccount);

const MODES = ["off", "testing", "live"];
const SWITCH_ID = /^[a-z][a-z0-9-]{0,40}$/;
export const ASSISTANT_REPLY = "This is a sample screen. When it is connected, I will prepare a draft change for you to review and compare before it goes live.";

type AgentRow = { id: number; channel: string; name: string; mode: string; settings_json: string };

/** The agent of this number, created off on first use. */
async function agentOf(c: Parameters<typeof acct>[0]): Promise<AgentRow> {
  const id = acct(c);
  await c.env.DB.prepare("INSERT OR IGNORE INTO ai_agents (wa_account_id) VALUES (?)").bind(id).run();
  return (await c.env.DB.prepare("SELECT id, channel, name, mode, settings_json FROM ai_agents WHERE wa_account_id=?").bind(id).first<AgentRow>())!;
}
const shape = (a: AgentRow) => ({ id: a.id, channel: a.channel, name: a.name, mode: a.mode, settings: JSON.parse(a.settings_json || "{}") as Record<string, boolean> });

ai.get("/agent", async (c) => c.json(shape(await agentOf(c))));

ai.put("/agent", requirePerm("settings"), async (c) => {
  const b: any = await c.req.json().catch(() => null);
  const cur = await agentOf(c);
  let mode = cur.mode;
  if (b?.mode !== undefined) {
    if (!MODES.includes(b.mode)) return c.json({ error: "Mode must be off, testing or live." }, 400);
    mode = b.mode;
  }
  let settings = JSON.parse(cur.settings_json || "{}") as Record<string, boolean>;
  if (b?.settings !== undefined) {
    const s = b.settings;
    if (!s || typeof s !== "object" || Array.isArray(s) || Object.keys(s).length > 60 || !Object.entries(s).every(([k, v]) => SWITCH_ID.test(k) && typeof v === "boolean")) {
      return c.json({ error: "Settings must be switches: a short name and true or false." }, 400);
    }
    settings = { ...settings, ...s };
  }
  await c.env.DB.prepare("UPDATE ai_agents SET mode=?, settings_json=?, updated_by=?, updated_at=datetime('now') WHERE id=?").bind(mode, JSON.stringify(settings), c.get("user").id, cur.id).run();
  return c.json(shape(await agentOf(c)));
});

// ------------------------------------------------------------------ flow: steps, rules and tools (shared/aiFlow.ts)
ai.get("/templates", (c) => c.json({ templates: TEMPLATES.map(({ id, name, about, flow }) => ({ id, name, about, steps: flow.steps.length })) }));

ai.get("/flow", async (c) => {
  const row = await c.env.DB.prepare("SELECT flow_json FROM ai_agents WHERE id=?").bind((await agentOf(c)).id).first<{ flow_json: string }>();
  return c.json(parseFlow(row?.flow_json));
});

async function saveFlow(c: Parameters<typeof acct>[0], flow: unknown) {
  const a = await agentOf(c);
  await c.env.DB.prepare("UPDATE ai_agents SET flow_json=?, updated_by=?, updated_at=datetime('now') WHERE id=?").bind(JSON.stringify(flow), c.get("user").id, a.id).run();
}

ai.put("/flow", requirePerm("settings"), async (c) => {
  const r = cleanFlow(await c.req.json().catch(() => null));
  if ("error" in r) return c.json({ error: r.error }, 400);
  await saveFlow(c, r.flow);
  return c.json(r.flow);
});

/** Replaces the flow with a template's copy. The agent is then edited like any other; the template is only a head start. */
ai.post("/flow/template", requirePerm("settings"), async (c) => {
  const b: any = await c.req.json().catch(() => null);
  const flow = typeof b?.id === "string" ? fromTemplate(b.id) : null;
  if (!flow) return c.json({ error: "Unknown template." }, 400);
  await saveFlow(c, flow);
  return c.json(flow);
});

// ------------------------------------------------------------------ assistant chats
const title = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 60) : null);

ai.get("/chats", async (c) => {
  const a = await agentOf(c);
  const { results } = await c.env.DB.prepare("SELECT id, title, created_at FROM ai_chats WHERE agent_id=? ORDER BY id DESC LIMIT 100").bind(a.id).all();
  return c.json({ chats: results });
});

ai.post("/chats", async (c) => {
  const a = await agentOf(c);
  const b: any = await c.req.json().catch(() => null);
  const row = await c.env.DB.prepare("INSERT INTO ai_chats (agent_id, title, created_by) VALUES (?,?,?) RETURNING id").bind(a.id, title(b?.title) ?? "New chat", c.get("user").id).first<{ id: number }>();
  return c.json({ id: row!.id }, 201);
});

async function chatOf(c: Parameters<typeof acct>[0], id: number) {
  const a = await agentOf(c);
  return c.env.DB.prepare("SELECT id, title FROM ai_chats WHERE id=? AND agent_id=?").bind(id, a.id).first<{ id: number; title: string }>();
}

ai.get("/chats/:id", async (c) => {
  const chat = await chatOf(c, Number(c.req.param("id")));
  if (!chat) return c.json({ error: "Chat not found" }, 404);
  const { results } = await c.env.DB.prepare("SELECT id, who, body, created_at FROM ai_chat_messages WHERE chat_id=? ORDER BY id LIMIT 500").bind(chat.id).all();
  return c.json({ id: chat.id, title: chat.title, messages: results });
});

/** Adds the person's message and the assistant's reply (a fixed line for now) in one step, so the two always stay together. */
ai.post("/chats/:id/messages", async (c) => {
  const chat = await chatOf(c, Number(c.req.param("id")));
  if (!chat) return c.json({ error: "Chat not found" }, 404);
  const b: any = await c.req.json().catch(() => null);
  const text = typeof b?.text === "string" ? b.text.trim() : "";
  if (!text || text.length > 2000) return c.json({ error: "Write the change you want (up to 2000 characters)." }, 400);
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO ai_chat_messages (chat_id, who, body) VALUES (?, 'you', ?)").bind(chat.id, text),
    c.env.DB.prepare("INSERT INTO ai_chat_messages (chat_id, who, body) VALUES (?, 'ai', ?)").bind(chat.id, ASSISTANT_REPLY),
    c.env.DB.prepare("UPDATE ai_chats SET title=? WHERE id=? AND title='New chat'").bind(text.slice(0, 48), chat.id),
  ]);
  return c.json({ ok: true, reply: ASSISTANT_REPLY }, 201);
});

ai.delete("/chats/:id", async (c) => {
  const chat = await chatOf(c, Number(c.req.param("id")));
  if (!chat) return c.json({ error: "Chat not found" }, 404);
  await c.env.DB.prepare("DELETE FROM ai_chats WHERE id=?").bind(chat.id).run();
  return c.json({ ok: true });
});

export default ai;
