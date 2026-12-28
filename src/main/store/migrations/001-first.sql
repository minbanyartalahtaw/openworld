CREATE TABLE channels (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  about TEXT NOT NULL,
  color TEXT NOT NULL,
  lead_agent_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
) STRICT;

CREATE TABLE channel_members (
  channel_id TEXT NOT NULL REFERENCES channels (id) ON DELETE CASCADE,
  agent_id TEXT NOT NULL,
  seat INTEGER NOT NULL,
  PRIMARY KEY (channel_id, agent_id)
) STRICT;

-- author_name keeps old lines readable after their agent is gone.
CREATE TABLE messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  thread_kind TEXT NOT NULL CHECK (thread_kind IN ('agent', 'channel')),
  thread_id TEXT NOT NULL,
  author_kind TEXT NOT NULL CHECK (author_kind IN ('user', 'agent')),
  author_id TEXT,
  author_name TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX messages_by_thread ON messages (thread_kind, thread_id, id);

-- The activity log. Nothing writes to it before Phase 4.
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  agent_id TEXT,
  kind TEXT NOT NULL,
  data_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX events_by_agent ON events (agent_id, id);

-- Which channel seats a deleted agent had, so Undo can give them back.
CREATE TABLE deleted_agents (
  agent_id TEXT PRIMARY KEY,
  deleted_at INTEGER NOT NULL,
  seats_json TEXT NOT NULL
) STRICT;
