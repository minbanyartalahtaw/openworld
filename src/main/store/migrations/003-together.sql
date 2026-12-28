-- Agents write to each other (`pair` chats, `to_agent_id`), and the app adds notes. SQLite cannot change
-- a CHECK, so the table is made again. Ids are never used twice, not even those of deleted messages.
CREATE TABLE messages_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  thread_kind TEXT NOT NULL CHECK (thread_kind IN ('agent', 'channel', 'pair')),
  thread_id TEXT NOT NULL,
  author_kind TEXT NOT NULL CHECK (author_kind IN ('user', 'agent', 'note')),
  author_id TEXT,
  author_name TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  stopped INTEGER NOT NULL DEFAULT 0,
  to_agent_id TEXT,
  chain_id TEXT
) STRICT;
INSERT INTO messages_new (id, thread_kind, thread_id, author_kind, author_id, author_name, text, created_at, stopped)
  SELECT id, thread_kind, thread_id, author_kind, author_id, author_name, text, created_at, stopped FROM messages;
DELETE FROM sqlite_sequence WHERE name = 'messages_new';
INSERT INTO sqlite_sequence (name, seq) SELECT 'messages_new', seq FROM sqlite_sequence WHERE name = 'messages';
DROP TABLE messages;
ALTER TABLE messages_new RENAME TO messages;
CREATE INDEX messages_by_thread ON messages (thread_kind, thread_id, id);

ALTER TABLE events ADD COLUMN other_agent_id TEXT;
ALTER TABLE events ADD COLUMN chain_id TEXT;
ALTER TABLE events ADD COLUMN channel_id TEXT;

-- What every answer used. Kept when its agent is deleted, so the totals stay right.
CREATE TABLE usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  agent_id TEXT,
  message_id INTEGER,
  chain_id TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('answer', 'summary')),
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  tokens_in INTEGER NOT NULL,
  tokens_cached INTEGER NOT NULL,
  tokens_out INTEGER NOT NULL,
  cost_usd REAL NOT NULL,
  ms INTEGER NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX usage_by_message ON usage (message_id);
CREATE INDEX usage_by_time ON usage (created_at);

CREATE TABLE channel_summaries (
  channel_id TEXT PRIMARY KEY REFERENCES channels (id) ON DELETE CASCADE,
  up_to_message_id INTEGER NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
