-- AI agent, step 1 (storage only): the agent of a WhatsApp number (its mode and switches) and the assistant chats used to change it.
-- Nothing here talks to customers yet. `channel` is stored from day one so Instagram or others can be added without a rebuild.
-- wa_account_id = the gateway's number id, as in crm_tasks and the pipeline.
CREATE TABLE IF NOT EXISTS ai_agents (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  wa_account_id  INTEGER NOT NULL UNIQUE,
  channel        TEXT NOT NULL DEFAULT 'whatsapp',
  name           TEXT NOT NULL DEFAULT 'Default agent',
  mode           TEXT NOT NULL DEFAULT 'off' CHECK (mode IN ('off','testing','live')),
  settings_json  TEXT NOT NULL DEFAULT '{}',   -- { <switch id>: boolean }
  updated_by     INTEGER,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ai_chats (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  agent_id    INTEGER NOT NULL REFERENCES ai_agents(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  created_by  INTEGER,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ai_chats_agent ON ai_chats (agent_id, id DESC);

CREATE TABLE IF NOT EXISTS ai_chat_messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id     INTEGER NOT NULL REFERENCES ai_chats(id) ON DELETE CASCADE,
  who         TEXT NOT NULL CHECK (who IN ('you','ai')),
  body        TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ai_chat_messages_chat ON ai_chat_messages (chat_id, id);
