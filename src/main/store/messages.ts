import type { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import type { Attached, Line, Message, Ran, Thread } from '../../shared/town'
import type { Kept } from './attachments'

/** How many messages one page of a chat holds. */
export const page = 50
const read = `SELECT m.id, thread_kind, author_kind, author_id, author_name, text, m.created_at, stopped, to_agent_id, model, tokens_in + tokens_out AS tokens, cost_usd, ms, command, output, exit_code, command_ms
  FROM messages m LEFT JOIN usage u ON u.message_id = m.id`

const toMessage = (row: Record<string, unknown>): Message => ({
  id: row['id'] as number,
  who: row['author_kind'] === 'user' ? 'player' : row['author_kind'] === 'note' ? 'note' : ((row['author_id'] as string | null) ?? ''),
  name: row['author_name'] as string, text: row['text'] as string, at: row['created_at'] as number, stopped: row['stopped'] === 1,
  to: row['to_agent_id'] as string | null,
  use: row['model'] === null ? null : { model: row['model'] as string, tokens: row['tokens'] as number, usd: row['cost_usd'] as number, ms: row['ms'] as number },
  ran: row['command'] === null ? null : { command: row['command'] as string, output: row['output'] as string, code: row['exit_code'] as number | null, ms: row['command_ms'] as number }
})

/** What belongs to a message besides its text. */
export interface Extra { stopped?: boolean; to?: string | null; chain?: string | null; ran?: Ran | null; files?: Kept[] }

/** Everything that was said, by you, by agents, and by the app itself. */
export class Messages {
  constructor(private db: DatabaseSync, private shared: string) {}

  private withFiles(rows: Record<string, unknown>[]): Message[] {
    const said = rows.map(toMessage)
    if (!said.some((one) => one.who === 'player')) return said
    const channel = rows[0]['thread_kind'] === 'channel'
    const files = new Map<number, Attached[]>()
    for (const row of this.db.prepare('SELECT id, message_id, name, path, size, view IS NOT NULL AS picture FROM attachments WHERE message_id IN (SELECT value FROM json_each(?)) ORDER BY id').all(JSON.stringify(said.map(({ id }) => id)))) {
      const message = row['message_id'] as number
      const path = row['path'] as string
      files.set(message, [...files.get(message) ?? [], { id: row['id'] as number, name: row['name'] as string, path: channel ? join(this.shared, path) : path, size: row['size'] as number, picture: row['picture'] === 1 }])
    }
    return said.map((one) => (files.has(one.id) ? { ...one, files: files.get(one.id)! } : one))
  }

  pictures(said: number[], most: number): { path: string; data: Uint8Array }[] {
    return this.db.prepare('SELECT path, view, thread_kind FROM attachments a JOIN messages m ON m.id = a.message_id WHERE message_id IN (SELECT value FROM json_each(?)) AND view IS NOT NULL ORDER BY a.id DESC LIMIT ?').all(JSON.stringify(said), most).reverse()
      .map((row) => ({ path: row['thread_kind'] === 'channel' ? join(this.shared, row['path'] as string) : row['path'] as string, data: row['view'] as Uint8Array }))
  }

  picture(id: number): Uint8Array | null {
    return (this.db.prepare('SELECT view FROM attachments WHERE id = ?').get(id)?.['view'] as Uint8Array | null | undefined) ?? null
  }

  /** The newest page before the message `before`, oldest first. */
  list({ kind, id }: Thread, before: number | null): { messages: Message[]; more: boolean } {
    const rows = this.db.prepare(`${read} WHERE thread_kind = ? AND thread_id = ? AND m.id < ? ORDER BY m.id DESC LIMIT ?`)
      .all(kind, id, before ?? Number.MAX_SAFE_INTEGER, page + 1)
    return { messages: this.withFiles(rows.slice(0, page).reverse()), more: rows.length > page }
  }

  add({ kind, id }: Thread, { who, name, text }: Line, time = Date.now(), { stopped = false, to = null, chain = null, ran = null, files = [] }: Extra = {}): number {
    const author = who === 'player' ? 'user' : who === 'note' ? 'note' : 'agent'
    const message = this.db.prepare('INSERT INTO messages (thread_kind, thread_id, author_kind, author_id, author_name, text, created_at, stopped, to_agent_id, chain_id, command, output, exit_code, command_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id')
      .get(kind, id, author, author === 'agent' ? who || null : null, name, text, time, stopped ? 1 : 0, to, chain, ran?.command ?? null, ran?.output ?? null, ran?.code ?? null, ran?.ms ?? null)!['id'] as number
    for (const { name, path, size, view } of files) this.db.prepare('INSERT INTO attachments (message_id, name, path, size, view) VALUES (?, ?, ?, ?, ?)').run(message, name, path, size, view)
    return message
  }

  get(id: number): Message {
    return this.withFiles([this.db.prepare(`${read} WHERE m.id = ?`).get(id)!])[0]
  }

  /** The newest messages after the message `after`, oldest first. */
  since({ kind, id }: Thread, after: number, most: number): Message[] {
    const rows = this.db.prepare(`${read} WHERE thread_kind = ? AND thread_id = ? AND m.id > ? AND command IS NULL ORDER BY m.id DESC LIMIT ?`)
      .all(kind, id, after, most).reverse()
    return this.withFiles(rows)
  }

  /** How much was said after the message `after`. Notes of the app do not count. */
  count({ kind, id }: Thread, after = 0): number {
    return this.db.prepare("SELECT count(*) AS n FROM messages WHERE thread_kind = ? AND thread_id = ? AND id > ? AND author_kind != 'note'").get(kind, id, after)!['n'] as number
  }

  last({ kind, id }: Thread): Message | null {
    const row = this.db.prepare(`${read} WHERE thread_kind = ? AND thread_id = ? AND author_kind != 'note' ORDER BY m.id DESC LIMIT 1`).get(kind, id)
    return row ? this.withFiles([row])[0] : null
  }

  clear({ kind, id }: Thread): void {
    this.db.prepare('DELETE FROM messages WHERE thread_kind = ? AND thread_id = ?').run(kind, id)
  }

  /** Forgets everything one agent and others wrote to each other. */
  clearPairs(agent: string): void {
    this.db.prepare("DELETE FROM messages WHERE thread_kind = 'pair' AND instr(thread_id, ?) > 0").run(agent)
  }
}
