import type { DatabaseSync } from 'node:sqlite'
import type { Line, Message, Ran, Thread } from '../../shared/town'

/** How many messages one page of a chat holds. */
export const page = 50
const read = `SELECT m.id, author_kind, author_id, author_name, text, m.created_at, stopped, to_agent_id, model, tokens_in + tokens_out AS tokens, cost_usd, ms, command, output, exit_code, command_ms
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
export interface Extra { stopped?: boolean; to?: string | null; chain?: string | null; ran?: Ran | null }

/** Everything that was said, by you, by agents, and by the app itself. */
export class Messages {
  constructor(private db: DatabaseSync) {}

  /** The newest page before the message `before`, oldest first. */
  list({ kind, id }: Thread, before: number | null): { messages: Message[]; more: boolean } {
    const rows = this.db.prepare(`${read} WHERE thread_kind = ? AND thread_id = ? AND m.id < ? ORDER BY m.id DESC LIMIT ?`)
      .all(kind, id, before ?? Number.MAX_SAFE_INTEGER, page + 1)
    return { messages: rows.slice(0, page).reverse().map(toMessage), more: rows.length > page }
  }

  add({ kind, id }: Thread, { who, name, text }: Line, time = Date.now(), { stopped = false, to = null, chain = null, ran = null }: Extra = {}): number {
    const author = who === 'player' ? 'user' : who === 'note' ? 'note' : 'agent'
    return this.db.prepare('INSERT INTO messages (thread_kind, thread_id, author_kind, author_id, author_name, text, created_at, stopped, to_agent_id, chain_id, command, output, exit_code, command_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id')
      .get(kind, id, author, author === 'agent' ? who || null : null, name, text, time, stopped ? 1 : 0, to, chain, ran?.command ?? null, ran?.output ?? null, ran?.code ?? null, ran?.ms ?? null)!['id'] as number
  }

  get(id: number): Message {
    return toMessage(this.db.prepare(`${read} WHERE m.id = ?`).get(id)!)
  }

  /** The newest messages after the message `after`, oldest first. */
  since({ kind, id }: Thread, after: number, most: number): Message[] {
    return this.db.prepare(`${read} WHERE thread_kind = ? AND thread_id = ? AND m.id > ? AND command IS NULL ORDER BY m.id DESC LIMIT ?`)
      .all(kind, id, after, most).reverse().map(toMessage)
  }

  /** How much was said after the message `after`. Notes of the app do not count. */
  count({ kind, id }: Thread, after = 0): number {
    return this.db.prepare("SELECT count(*) AS n FROM messages WHERE thread_kind = ? AND thread_id = ? AND id > ? AND author_kind != 'note'").get(kind, id, after)!['n'] as number
  }

  last({ kind, id }: Thread): Message | null {
    const row = this.db.prepare(`${read} WHERE thread_kind = ? AND thread_id = ? AND author_kind != 'note' ORDER BY m.id DESC LIMIT 1`).get(kind, id)
    return row ? toMessage(row) : null
  }

  clear({ kind, id }: Thread): void {
    this.db.prepare('DELETE FROM messages WHERE thread_kind = ? AND thread_id = ?').run(kind, id)
  }

  /** Forgets everything one agent and others wrote to each other. */
  clearPairs(agent: string): void {
    this.db.prepare("DELETE FROM messages WHERE thread_kind = 'pair' AND instr(thread_id, ?) > 0").run(agent)
  }
}
