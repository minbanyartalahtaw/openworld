import { isDeepStrictEqual } from 'node:util'
import type { NoteOwner } from '../../shared/ipc'
import { type Agent, type Channel, type Line, type Message, type Thread, townMind } from '../../shared/town'
import { Agents } from './agents'
import { Channels } from './channels'
import { type OldTown, oldTown } from './checks'
import { openDatabase, transaction } from './db'
import { agentIdFrom } from './ids'
import { Keys, type Lock } from './keys'
import { Me } from './me'
import { type Extra, Messages } from './messages'
import type { Notes } from './notes'
import { storePaths } from './paths'
import { Records, type Used } from './records'
import { SettingsStore } from './settings'
import { TownStore } from './town'
import { Works } from './works'

/** How long deleted agents and channels are kept: 30 days. */
export const keepFor = 30 * 24 * 60 * 60 * 1000

/** Without a lock, keys are never written down. */
const noLock: Lock = { safe: () => Promise.resolve(false), close: () => Promise.reject(new Error('No lock')), open: () => Promise.reject(new Error('No lock')) }

/**
 * Everything the app saves, opened from one folder. Work that touches more than one kind of data
 * is here; the rest is in the parts. All of it is synchronous, so two changes never mix.
 */
export function openStore(root: string, now = Date.now(), lock: Lock = noLock) {
  const problems: string[] = []
  const report = (problem: string): void => { problems.push(problem) }
  const paths = storePaths(root)
  const db = openDatabase(paths.database, report)
  let town = new TownStore(paths, report)
  let me = new Me(paths, report)
  let agents = new Agents(paths, report)
  const messages = new Messages(db)
  const records = new Records(db, (id) => agents.nameOf(id))
  const channels = new Channels(db, messages, records, (id) => agents.has(id))
  const works = new Works(db)
  const settings = new SettingsStore(paths, report)
  const keys = new Keys(paths, lock, report)
  channels.sweep(now - keepFor)
  agents.emptyTrash(now - keepFor)

  const notesOf = (owner: NoteOwner): Notes => (owner === 'me' ? me.notes : agents.memory(owner))
  const checkThread = ({ kind, id }: Thread): void => {
    const there = kind === 'pair' ? id.split('.').some((one) => agents.has(one)) : kind === 'agent' ? agents.has(id) : channels.has(id)
    if (!there) throw new Error('No such chat')
  }

  /** True when something was made after an import, so running it again would lose that. */
  const hasNewer = (old: OldTown): boolean => {
    const files = new Map(old.profiles)
    const talks = new Map(old.residents.map(({ id }) => [agentIdFrom(id), files.get(id)?.talk.length ?? 0]))
    return (
      agents.list().some(({ id }) => !talks.has(id) || messages.count({ kind: 'agent', id }) > talks.get(id)!) ||
      channels.list().some(({ id, count }) => count > (old.channels.find((c) => c.id === id)?.talk.length ?? -1)) ||
      me.notes.list().some(({ text }) => !old.mine.notes.includes(text))
    )
  }

  /** Writes an old town into the new files. Everything keeps the same place when it runs twice. */
  const takeOver = (old: OldTown): void => {
    const ids = new Map(old.residents.map(({ id }) => [id, agentIdFrom(id)]))
    const files = new Map(old.profiles)
    const speaker = (line: Line): Line => ({ ...line, who: line.who === 'player' ? 'player' : (ids.get(line.who) ?? '') })
    for (const { id, ...agent } of old.residents) {
      const own = ids.get(id)!
      const { switches = [], memory = [], skills = [], tasks = [], routines = [] } = files.get(id) ?? {}
      if (!agents.has(own)) agents.build(own, { ...agent, mind: townMind() }, { switches, memory, skills, tasks, routines })
    }
    for (const note of me.notes.list()) me.notes.remove(note.id)
    for (const text of old.mine.notes) me.notes.add(text)
    me.save(old.mine)
    transaction(db, () => {
      const add = (thread: Thread, talk: Line[]): void => {
        messages.clear(thread)
        for (const line of talk) messages.add(thread, speaker(line), now)
      }
      for (const { id, talk, members, lead, ...channel } of old.channels) {
        const known = members.flatMap((m) => ids.get(m) ?? [])
        const first = ids.get(lead ?? '')
        db.prepare('DELETE FROM channels WHERE id = ?').run(id)
        channels.insert(id, { ...channel, members: known, lead: first && known.includes(first) ? first : (known[0] ?? null) }, now)
        add({ kind: 'channel', id }, talk)
      }
      for (const { id } of old.residents) add({ kind: 'agent', id: ids.get(id)! }, files.get(id)?.talk ?? [])
    })
  }

  /** Reads the files again and compares them with the old town. */
  const arrived = (old: OldTown): boolean => {
    me = new Me(paths, report)
    agents = new Agents(paths, report)
    const files = new Map(old.profiles)
    const said = (thread: Thread): number => messages.count(thread)
    return (
      isDeepStrictEqual(me.load().notes.map((n) => n.text), old.mine.notes) &&
      isDeepStrictEqual([me.load().skills, me.load().tasks], [old.mine.skills, old.mine.tasks]) &&
      old.residents.every(({ id, ...agent }) => {
        const { profile, id: own, ...found } = agents.list().find((a) => a.id === agentIdFrom(id)) ?? ({} as Agent)
        const file = files.get(id)
        return isDeepStrictEqual(found, { ...agent, mind: townMind(), instructions: agent.instructions.trim() }) && isDeepStrictEqual(profile.memory.map((n) => n.text), file?.memory ?? []) && said({ kind: 'agent', id: own }) === (file?.talk.length ?? 0)
      }) &&
      old.channels.every((c) => channels.has(c.id) && said({ kind: 'channel', id: c.id }) === c.talk.length)
    )
  }

  return {
    get town() { return town },
    get me() { return me },
    get agents() { return agents },
    channels,
    records,
    works,
    settings,
    keys,

    /** What could not be read, once. */
    problems: (): string[] => problems.splice(0),

    notes: notesOf,

    deleteAgents(ids: string[], time = Date.now()): Channel[] {
      for (const id of ids) {
        if (!agents.has(id)) throw new Error('No such agent')
        // The move is the last step, so a failed one also undoes the changes in the database.
        transaction(db, () => {
          channels.removeAgent(id, time)
          agents.discard(id, time)
        })
      }
      return channels.list()
    },

    restoreAgents(wanted: { id: string; slot: number }[]): { agents: Agent[]; channels: Channel[] } {
      const back = wanted.flatMap(({ id, slot }) => {
        const agent = agents.recover(id, slot)
        if (agent) transaction(db, () => channels.returnAgent(id))
        return agent ?? []
      })
      return { agents: back, channels: channels.list() }
    },

    readMessages(thread: Thread, before: number | null): { messages: Message[]; more: boolean } {
      checkThread(thread)
      return messages.list(thread, before)
    },

    /** `used` is what the answer cost to make. It is shown with the message from now on. */
    addMessage(thread: Thread, line: Line, extra: Extra = {}, used?: Omit<Used, 'message' | 'chain' | 'kind'>): Message {
      checkThread(thread)
      return transaction(db, () => {
        const id = messages.add(thread, line, Date.now(), extra)
        if (used) records.use({ ...used, message: id, chain: extra.chain ?? null, kind: 'answer' })
        return messages.get(id)
      })
    },

    /** The newest messages of a chat after the message `after`, oldest first. */
    messagesSince: (thread: Thread, after: number, most: number): Message[] => messages.since(thread, after, most),
    countSince: (thread: Thread, after: number): number => messages.count(thread, after),

    /** Writes one line in the activity log. Never what was said, only what happened. */
    logEvent(agent: string, kind: string, data: Record<string, string | number>): void {
      db.prepare('INSERT INTO events (agent_id, kind, data_json, created_at) VALUES (?, ?, ?, ?)').run(agent, kind, JSON.stringify(data), Date.now())
    },

    /** Takes over the town Phase 2 kept in browser storage. `town.json` comes last and marks it as done. */
    importOld(payload: unknown): 'done' | 'damaged' | 'skipped' {
      if (town.load()) return town.imported ? 'done' : 'skipped'
      let old: OldTown
      try {
        old = oldTown(payload)
      } catch (error) {
        console.error('The old town is damaged', error)
        return 'damaged'
      }
      if (hasNewer(old)) return 'skipped'
      takeOver(old)
      if (!arrived(old)) throw new Error('The old town did not arrive completely')
      town.save({ map: old.map, time: old.time, color: old.mine.color }, new Date(now).toISOString())
      town = new TownStore(paths, report)
      if (!town.imported) throw new Error('The old map did not arrive')
      console.log(`Imported the town from browser storage: ${old.residents.length} agents, ${old.channels.length} channels`)
      return 'done'
    },

    close: (): void => db.close()
  }
}
export type Store = ReturnType<typeof openStore>
