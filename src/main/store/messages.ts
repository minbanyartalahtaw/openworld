import type { DatabaseSync } from 'node:sqlite'
import type { Line, Message, Thread } from '../../shared/town'

/** How many messages one page of a chat holds. */
export const page = 50
const columns = 'id, author_kind, author_id, author_name, text, created_at, stopped'

const toMessage = (row: Record<string, unknown>): Message => ({
  id: row['id'] as number,
  who: row['author_kind'] === 'user' ? 'player' : ((row['author_id'] as string | null) ?? ''),
  name: row['author_name'] as string, text: row['text'] as string, at: row['created_at'] as number, stopped: row['stopped'] === 1
})

/** Everything that was said, by you and by agents. */
export class Messages {
  constructor(private db: DatabaseSync) {}

  /** The newest page before the message `before`, oldest first. */
  list({ kind, id }: Thread, before: number | null): { messages: Message[]; more: boolean } {
    const rows = this.db.prepare(`SELECT ${columns} FROM messages WHERE thread_kind = ? AND thread_id = ? AND id < ? ORDER BY id DESC LIMIT ?`)
      .all(kind, id, before ?? Number.MAX_SAFE_INTEGER, page + 1)
    return { messages: rows.slice(0, page).reverse().map(toMessage), more: rows.length > page }
  }

  add({ kind, id }: Thread, { who, name, text }: Line, time = Date.now(), stopped = false): Message {
    const row = this.db.prepare(`INSERT INTO messages (thread_kind, thread_id, author_kind, author_id, author_name, text, created_at, stopped) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING ${columns}`)
      .get(kind, id, who === 'player' ? 'user' : 'agent', who === 'player' ? null : who || null, name, text, time, stopped ? 1 : 0)
    return toMessage(row!)
  }

  /** The newest messages after the message `after`, oldest first. */
  since({ kind, id }: Thread, after: number, most: number): Message[] {
    return this.db.prepare(`SELECT ${columns} FROM messages WHERE thread_kind = ? AND thread_id = ? AND id > ? ORDER BY id DESC LIMIT ?`)
      .all(kind, id, after, most).reverse().map(toMessage)
  }

  count({ kind, id }: Thread): number {
    return this.db.prepare('SELECT count(*) AS n FROM messages WHERE thread_kind = ? AND thread_id = ?').get(kind, id)!['n'] as number
  }

  last({ kind, id }: Thread): Message | null {
    const row = this.db.prepare(`SELECT ${columns} FROM messages WHERE thread_kind = ? AND thread_id = ? ORDER BY id DESC LIMIT 1`).get(kind, id)
    return row ? toMessage(row) : null
  }

  clear({ kind, id }: Thread): void {
    this.db.prepare('DELETE FROM messages WHERE thread_kind = ? AND thread_id = ?').run(kind, id)
  }
}
