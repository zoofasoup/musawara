-- Automation engine, phase 1: DM-style automations (comment to DM, story mention reply, story reply, live comment, DM keyword)
-- and a log of what each one did. Runs are fed by the Meta webhook (/api/webhooks/meta). Nothing here stores names or message
-- text: only platform-scoped ids (sender_ref = the sender's Instagram/Facebook scoped id) and a short reason code.
CREATE TABLE IF NOT EXISTS automations (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id     INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  channel       TEXT NOT NULL CHECK (channel IN ('instagram','facebook','whatsapp')),
  trigger_type  TEXT NOT NULL CHECK (trigger_type IN ('comment_keyword','story_mention','story_reply','live_comment','dm_keyword','new_follower_ask')),
  trigger_json  TEXT NOT NULL DEFAULT '{}',   -- { keywords: string[], match: 'contains'|'exact', media_ids?: string[] }
  action_json   TEXT NOT NULL DEFAULT '{}',   -- { steps: [ {type:'send_dm'|'send_link'|'ask_follow'|'public_reply', ...} ] } in order
  enabled       INTEGER NOT NULL DEFAULT 0,
  daily_limit   INTEGER NOT NULL DEFAULT 200, -- most messages sent per Jakarta day
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_automations_client ON automations (client_id, enabled);

CREATE TABLE IF NOT EXISTS automation_runs (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  automation_id     INTEGER NOT NULL REFERENCES automations(id) ON DELETE CASCADE,
  external_event_id TEXT NOT NULL,            -- the platform's id for the comment / message: Meta retries, this makes a run happen once
  sender_ref        TEXT,
  status            TEXT NOT NULL CHECK (status IN ('sent','skipped','failed')),
  reason            TEXT,                      -- short code: no_permission, daily_limit, awaiting_follow, ...
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (automation_id, external_event_id)
);
CREATE INDEX IF NOT EXISTS idx_automation_runs_day ON automation_runs (automation_id, status, created_at);
