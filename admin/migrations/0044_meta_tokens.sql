-- More than one Meta token. The shared token in app_settings stays the default; an ad account can point at its own token
-- (a client with a Business Manager of its own). token_id NULL = the default, so every existing account is unchanged.
CREATE TABLE IF NOT EXISTS meta_tokens (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  label      TEXT NOT NULL,
  token_enc  TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
ALTER TABLE ad_accounts ADD COLUMN token_id INTEGER REFERENCES meta_tokens(id);
