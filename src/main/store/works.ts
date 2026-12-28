import { statSync } from 'node:fs'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { isMissing } from './files'

const look = (file: string): { size: number; changed: number } | null => {
  try {
    const { size, mtimeMs } = statSync(file)
    return { size, changed: Math.floor(mtimeMs) }
  } catch (error) {
    if (isMissing(error)) return null
    throw error
  }
}

/** Remembers which files agents made, so an agent never changes one of yours without asking. */
export class Works {
  constructor(private db: DatabaseSync) {}

  /** True when a file is there that this agent did not make, or that somebody changed after it. */
  isYours(agent: string, folder: string, path: string): boolean {
    const now = look(join(folder, path))
    if (!now) return false
    const row = this.db.prepare('SELECT size, changed_at FROM agent_files WHERE agent_id = ? AND path = ?').get(agent, path)
    return row?.['size'] !== now.size || row['changed_at'] !== now.changed
  }

  /** Call after an agent wrote a file it may call its own. */
  keep(agent: string, folder: string, path: string, time = Date.now()): void {
    const now = look(join(folder, path))
    if (now) this.db.prepare(`INSERT INTO agent_files (agent_id, path, size, changed_at, made_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT DO UPDATE SET size = excluded.size, changed_at = excluded.changed_at`).run(agent, path, now.size, now.changed, time)
  }

  knows(agent: string, path: string): boolean {
    return Boolean(this.db.prepare('SELECT 1 FROM agent_files WHERE agent_id = ? AND path = ?').get(agent, path))
  }
}
