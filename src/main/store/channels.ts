import type { DatabaseSync } from 'node:sqlite'
import { knownStyle } from '../../shared/shop'
import { type Channel, type NewChannel, gistOf, limits } from '../../shared/town'
import { listOf, shape, text, whole, flag } from './checks'
import { transaction } from './db'
import { newChannelId } from './ids'
import type { Messages } from './messages'
import type { Records } from './records'

interface Seat { channel: string; seat: number; lead: boolean }
const seatList = listOf(shape<Seat>({ channel: text(), seat: whole(0, 1000), lead: flag }))

/** Channels and who is in them. A deleted channel stays in the table for a while, so it can come back. */
export class Channels {
  constructor(private db: DatabaseSync, private messages: Messages, private records: Records, private agentExists: (id: string) => boolean) {}

  list(): Channel[] {
    return this.db.prepare('SELECT id FROM channels WHERE deleted_at IS NULL ORDER BY created_at, rowid').all().map((row) => this.read(row['id'] as string))
  }

  has(id: string): boolean {
    return this.db.prepare('SELECT 1 FROM channels WHERE id = ? AND deleted_at IS NULL').get(id) !== undefined
  }

  create(channel: NewChannel): Channel {
    this.checkRoom()
    this.checkMembers(channel.members)
    const id = newChannelId()
    transaction(this.db, () => this.insert(id, channel, Date.now()))
    return this.show(id)
  }

  /** Adds a channel under a known id. Call inside a transaction. */
  insert(id: string, { name, about, color, style, members, lead }: NewChannel, time: number): void {
    this.db.prepare('INSERT INTO channels (id, name, about, color, style, lead_agent_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(id, name, about, color, style, lead, time, time)
    this.seat(id, members)
  }

  update({ id, name, about, color, style, members, lead }: NewChannel & { id: string }): Channel {
    if (!this.has(id)) throw new Error('No such channel')
    this.checkMembers(members)
    transaction(this.db, () => {
      this.db.prepare('UPDATE channels SET name = ?, about = ?, color = ?, style = ?, lead_agent_id = ?, updated_at = ? WHERE id = ?').run(name, about, color, style, lead, Date.now(), id)
      this.db.prepare('DELETE FROM channel_members WHERE channel_id = ?').run(id)
      this.seat(id, members)
    })
    return this.show(id)
  }

  delete(id: string, time = Date.now()): void {
    if (!this.has(id)) throw new Error('No such channel')
    this.db.prepare('UPDATE channels SET deleted_at = ? WHERE id = ?').run(time, id)
  }

  restore(id: string): Channel {
    this.checkRoom()
    const { changes } = this.db.prepare('UPDATE channels SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL').run(id)
    if (!changes) throw new Error('No such channel')
    return this.show(id)
  }

  /** Takes an agent out of every channel and remembers its seats. The next member becomes lead. Call inside a transaction. */
  removeAgent(agent: string, time: number): void {
    const seats = this.db.prepare('SELECT channel_id, seat, lead_agent_id = agent_id AS lead FROM channel_members JOIN channels ON id = channel_id WHERE agent_id = ?').all(agent)
      .map((row): Seat => ({ channel: row['channel_id'] as string, seat: row['seat'] as number, lead: row['lead'] === 1 }))
    this.db.prepare('INSERT OR REPLACE INTO deleted_agents (agent_id, deleted_at, seats_json) VALUES (?, ?, ?)').run(agent, time, JSON.stringify(seats))
    this.db.prepare('DELETE FROM channel_members WHERE agent_id = ?').run(agent)
    this.db.prepare(`UPDATE channels SET lead_agent_id = (SELECT agent_id FROM channel_members WHERE channel_id = id ORDER BY seat LIMIT 1) WHERE lead_agent_id = ?`).run(agent)
  }

  /** Gives a restored agent its seats back, where there still is room. Call inside a transaction. */
  returnAgent(agent: string): void {
    const row = this.db.prepare('DELETE FROM deleted_agents WHERE agent_id = ? RETURNING seats_json').get(agent)
    if (!row) return
    for (const { channel, seat, lead } of seatList(JSON.parse(row['seats_json'] as string))) {
      const taken = this.db.prepare('SELECT count(*) AS n FROM channel_members WHERE channel_id = ?').get(channel)!['n'] as number
      const known = this.db.prepare('SELECT 1 FROM channels WHERE id = ?').get(channel)
      if (!known || taken >= limits.members) continue
      this.db.prepare('INSERT INTO channel_members (channel_id, agent_id, seat) VALUES (?, ?, ?)').run(channel, agent, seat)
      if (lead) this.db.prepare('UPDATE channels SET lead_agent_id = ? WHERE id = ?').run(agent, channel)
    }
  }

  /** Forgets for good what was deleted before `time`. */
  sweep(time: number): void {
    transaction(this.db, () => {
      // An agent somebody took out of the trash by hand is not deleted any more.
      for (const row of this.db.prepare('SELECT agent_id, deleted_at FROM deleted_agents').all()) {
        const id = row['agent_id'] as string
        if (this.agentExists(id)) this.returnAgent(id)
        else if ((row['deleted_at'] as number) < time) {
          this.messages.clear({ kind: 'agent', id })
          this.messages.clearPairs(id)
          this.records.forget(id)
          this.db.prepare('DELETE FROM agent_files WHERE agent_id = ?').run(id)
          this.db.prepare('DELETE FROM deleted_agents WHERE agent_id = ?').run(id)
        }
      }
      for (const row of this.db.prepare('DELETE FROM channels WHERE deleted_at < ? RETURNING id').all(time)) this.messages.clear({ kind: 'channel', id: row['id'] as string })
    })
  }

  show(id: string): Channel {
    if (!this.has(id)) throw new Error('No such channel')
    return this.read(id)
  }

  private read(id: string): Channel {
    const row = this.db.prepare('SELECT name, about, color, style, lead_agent_id FROM channels WHERE id = ?').get(id)!
    // An agent whose folder is gone or damaged keeps its seat in the database, but nobody sees it.
    const members = this.db.prepare('SELECT agent_id FROM channel_members WHERE channel_id = ? ORDER BY seat, agent_id').all(id).map((m) => m['agent_id'] as string).filter(this.agentExists)
    const lead = row['lead_agent_id'] as string | null
    const thread = { kind: 'channel', id } as const
    const last = this.messages.last(thread)
    return {
      id, name: row['name'] as string, about: row['about'] as string, color: row['color'] as string, style: knownStyle(row['style']), members,
      lead: lead && members.includes(lead) ? lead : (members[0] ?? null),
      count: this.messages.count(thread), last: last && { who: last.who, name: last.name, text: gistOf(last) }
    }
  }

  private seat(id: string, members: string[]): void {
    members.forEach((agent, seat) => this.db.prepare('INSERT INTO channel_members (channel_id, agent_id, seat) VALUES (?, ?, ?)').run(id, agent, seat))
  }

  private checkRoom(): void {
    if (this.db.prepare('SELECT count(*) AS n FROM channels WHERE deleted_at IS NULL').get()!['n'] as number >= limits.channels) throw new Error(`There are ${limits.channels} channels already`)
  }

  private checkMembers(members: string[]): void {
    if (!members.every(this.agentExists)) throw new Error('No such agent')
  }
}
