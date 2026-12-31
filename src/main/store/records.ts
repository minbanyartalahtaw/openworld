import type { DatabaseSync } from 'node:sqlite'
import { type Activity, type Sum, type UsageReport, usageDays } from '../../shared/agent-events'

/** One answer, or one summary of a channel, and what it used. */
export interface Used {
  agent: string | null; message: number | null; chain: string | null; kind: 'answer' | 'summary'
  provider: string; model: string; read: number; cached: number; written: number; usd: number; ms: number
}
/** Something agents did together. Never what was said. `reply` tells an answer from a question. */
export interface Happened {
  agent: string; kind: 'message_sent' | 'message_received' | 'chain_stopped' | 'memory_saved' | 'memory_forgotten' | 'skill_used' | 'skill_saved' | 'skill_removed'
  other?: string | null; chain?: string | null; channel?: string | null; reply?: boolean; why?: string
}

/** What an event is called in an agent's activity list. A message is named by which way it went. */
const shown: Partial<Record<string, Activity['kind']>> = { chain_stopped: 'stopped', memory_saved: 'remembered', memory_forgotten: 'forgot', skill_used: 'used_skill', skill_saved: 'saved_skill', skill_removed: 'removed_skill', command_ran: 'ran' }

const sums = 'count(*) AS answers, coalesce(sum(tokens_in + tokens_out), 0) AS tokens, coalesce(sum(cost_usd), 0) AS usd'
const toSum = (row: Record<string, unknown> | undefined): Sum => ({ answers: row!['answers'] as number, tokens: row!['tokens'] as number, usd: row!['usd'] as number })

/** The app's log of what agents did and what it used. */
export class Records {
  constructor(private db: DatabaseSync, private nameOf: (agent: string) => string | undefined) {}

  use({ agent, message, chain, kind, provider, model, read, cached, written, usd, ms }: Used, time = Date.now()): void {
    this.db.prepare('INSERT INTO usage (agent_id, message_id, chain_id, kind, provider, model, tokens_in, tokens_cached, tokens_out, cost_usd, ms, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(agent, message, chain, kind, provider, model, read, cached, written, usd, ms, time)
  }

  /** Days are those of this computer's clock. */
  report(now = new Date()): UsageReport {
    const between = this.db.prepare(`SELECT ${sums} FROM usage WHERE created_at >= ? AND created_at < ?`)
    const start = (back: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - back).getTime()
    const rows = this.db.prepare(`SELECT agent_id, ${sums} FROM usage WHERE agent_id IS NOT NULL GROUP BY agent_id`).all()
    return {
      days: Array.from({ length: usageDays }, (_, i) => usageDays - 1 - i).map((back) => toSum(between.get(start(back), start(back - 1)))),
      agents: Object.fromEntries(rows.map((row) => [row['agent_id'] as string, toSum(row)]))
    }
  }

  add({ agent, kind, other = null, chain = null, channel = null, reply = false, why = '' }: Happened): void {
    this.db.prepare('INSERT INTO events (agent_id, kind, data_json, created_at, other_agent_id, chain_id, channel_id) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(agent, kind, JSON.stringify({ ...(reply && { reply }), ...(why && { why }) }), Date.now(), other, chain, channel)
  }

  /** The newest events of an agent, newest first. */
  activity(agent: string, most = 20): Activity[] {
    const rows = this.db.prepare(`SELECT e.id, kind, data_json, e.created_at, other_agent_id, name FROM events e LEFT JOIN channels c ON c.id = channel_id
      WHERE agent_id = ? AND kind IN ('message_sent', 'message_received', ${Object.keys(shown).map((kind) => `'${kind}'`).join(', ')}) ORDER BY e.id DESC LIMIT ?`).all(agent, most)
    return rows.map((row) => {
      const { reply, why } = JSON.parse(row['data_json'] as string) as { reply?: boolean; why?: string }
      const other = row['other_agent_id'] as string | null
      const kind = shown[row['kind'] as string] ?? (row['kind'] === 'message_sent' ? (reply ? 'answered' : 'asked') : reply ? 'got_reply' : 'was_asked')
      return { id: row['id'] as number, at: row['created_at'] as number, kind, other: other ? { id: other, name: this.nameOf(other) ?? 'an agent who left' } : null, channel: row['name'] as string | null, why: why ?? '' }
    })
  }

  forget(agent: string): void {
    this.db.prepare('DELETE FROM events WHERE agent_id = ?').run(agent)
  }

  /** What was said in a channel before the newest messages, in short. */
  summary(channel: string): { upTo: number; text: string } | null {
    const row = this.db.prepare('SELECT up_to_message_id, text FROM channel_summaries WHERE channel_id = ?').get(channel)
    return row ? { upTo: row['up_to_message_id'] as number, text: row['text'] as string } : null
  }

  keepSummary(channel: string, upTo: number, text: string): void {
    this.db.prepare(`INSERT INTO channel_summaries (channel_id, up_to_message_id, text, created_at) VALUES (?, ?, ?, ?)
      ON CONFLICT DO UPDATE SET up_to_message_id = excluded.up_to_message_id, text = excluded.text, created_at = excluded.created_at`).run(channel, upTo, text, Date.now())
  }
}
