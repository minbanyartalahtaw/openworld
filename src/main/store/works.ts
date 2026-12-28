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

/**
 * Remembers which files agents made, so an agent never changes one of yours without asking. `owner` is the
 * agent whose folder it is, or `shared` for the folder that all agents use.
 */
export class Works {
  constructor(private db: DatabaseSync) {}

  /** True when a file is there that no agent of this folder made, or that somebody changed after them. */
  isYours(owner: string, folder: string, path: string): boolean {
    const now = look(join(folder, path))
    if (!now) return false
    const row = this.db.prepare('SELECT size, changed_at FROM agent_files WHERE agent_id = ? AND path = ?').get(owner, path)
    return row?.['size'] !== now.size || row['changed_at'] !== now.changed
  }

  /** Call after the agent `by` wrote a file it may call its own. Whoever wrote it first stays its maker. */
  keep(owner: string, folder: string, path: string, by = owner, time = Date.now()): void {
    const now = look(join(folder, path))
    if (now) this.db.prepare(`INSERT INTO agent_files (agent_id, path, size, changed_at, made_at, made_by) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT DO UPDATE SET size = excluded.size, changed_at = excluded.changed_at`).run(owner, path, now.size, now.changed, time, by)
  }

  knows(owner: string, path: string): boolean {
    return Boolean(this.db.prepare('SELECT 1 FROM agent_files WHERE agent_id = ? AND path = ?').get(owner, path))
  }
}
