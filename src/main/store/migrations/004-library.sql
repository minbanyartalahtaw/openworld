-- Files in the folder that agents share belong to the owner 'shared', and this says who made them.
ALTER TABLE agent_files ADD COLUMN made_by TEXT;

-- What the Library shows. `place` is an agent's id, or 'shared'. `folder` is only a label.
CREATE TABLE library_files (
  id INTEGER PRIMARY KEY,
  place TEXT NOT NULL,
  path TEXT NOT NULL,
  size INTEGER NOT NULL,
  changed_at INTEGER NOT NULL,
  folder TEXT NOT NULL DEFAULT '',
  UNIQUE (place, path)
) STRICT;
