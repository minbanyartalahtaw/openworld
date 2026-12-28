-- An answer that was cut off, by Stop or by an error.
ALTER TABLE messages ADD COLUMN stopped INTEGER NOT NULL DEFAULT 0;

-- The files each agent made itself, as it left them. Any other file is yours.
CREATE TABLE agent_files (
  agent_id TEXT NOT NULL,
  path TEXT NOT NULL,
  size INTEGER NOT NULL,
  changed_at INTEGER NOT NULL,
  made_at INTEGER NOT NULL,
  PRIMARY KEY (agent_id, path)
) STRICT;
