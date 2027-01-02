import { isDeepStrictEqual } from 'node:util'
import { type Agent, type Channel, type Line, type Message, type Owner, type Sending, type Skill, type Thread, limits, townMind, ownTerminal } from '../../shared/town'
import { firstStyle } from '../../shared/shop'
import { Agents } from './agents'
import { dropFiles, keepFiles } from './attachments'
import { Burn } from './burn'
import { Channels } from './channels'
import { type OldTown, oldTown } from './checks'
import { openDatabase, transaction } from './db'
import { agentIdFrom } from './ids'
import { Keys, type Lock } from './keys'
import { Library, shared } from './library'
import { Links } from './links'
import { Me } from './me'
import { type Extra, Messages } from './messages'
import { Photos } from './photos'
import { storePaths } from './paths'
import { Records, type Used } from './records'
import { SettingsStore } from './settings'
import type { Skills } from './skills'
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
  const messages = new Messages(db, paths.shared)
  const records = new Records(db, (id) => agents.nameOf(id))
  const channels = new Channels(db, messages, records, (id) => agents.has(id))
  const works = new Works(db)
  const photos = new Photos(db)
  const settings = new SettingsStore(paths, report)
  const keys = new Keys(paths, lock, report)
  const links = new Links(paths, report)
  const used = () => [me.hero, ...agents.list().map(({ kind }) => kind), ...channels.list().map(({ style }) => style)]
  const burn = new Burn(paths, report, used(), town.load())
  channels.sweep(now - keepFor)
  agents.emptyTrash(now - keepFor)
  photos.sweep((id) => agents.has(id) || agents.inTrash(id))
  me.skills.sweep(now - keepFor)
  const library = new Library(db, paths, () => agents.ids(), (id) => agents.inTrash(id))

  const skillsOf = (place: Owner): Skills => (place === 'me' ? me.skills : agents.skills(place))
  /** The off list of an agent names its own skills and shared ones. The one of `me` has only shared ones. */
  const offName = (owner: Owner, place: Owner, id: string): string => (owner === 'me' ? id : `${place === 'me' ? 'me' : 'own'}/${id}`)
  const offOf = (owner: Owner): string[] => (owner === 'me' ? me.skillsOff : agents.skillsOff(owner))
  const turn = (owner: Owner, name: string, on: boolean): void => {
    const off = [...offOf(owner).filter((one) => one !== name), ...(on ? [] : [name])]
    if (owner === 'me') me.turnOff(off)
    else agents.turnOff(owner, off)
  }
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
      if (!agents.has(own)) agents.build(own, { ...agent, mind: townMind(), terminal: ownTerminal(), browser: false }, { switches, memory, skills, tasks, routines })
    }
    for (const note of me.notes.list()) me.notes.remove(note.id)
    for (const text of old.mine.notes) me.notes.add(text)
    me.takeOver(old.mine.skills, old.mine.tasks)
    transaction(db, () => {
      const add = (thread: Thread, talk: Line[]): void => {
        messages.clear(thread)
        for (const line of talk) messages.add(thread, speaker(line), now)
      }
      for (const { id, talk, members, lead, ...channel } of old.channels) {
        const known = members.flatMap((m) => ids.get(m) ?? [])
        const first = ids.get(lead ?? '')
        db.prepare('DELETE FROM channels WHERE id = ?').run(id)
        channels.insert(id, { ...channel, style: firstStyle, members: known, lead: first && known.includes(first) ? first : (known[0] ?? null) }, now)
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
    const cameOver = (skills: Skills, lines: string[]): boolean => lines.every((line) => !line.trim() || skills.find(line.trim().replace(/\s+/g, ' ').slice(0, limits.skillName)) !== undefined)
    return (
      isDeepStrictEqual(me.load().notes.map((n) => n.text), old.mine.notes) &&
      isDeepStrictEqual(me.load().tasks, old.mine.tasks) && cameOver(me.skills, old.mine.skills) &&
      old.residents.every(({ id, ...agent }) => {
        const { profile, id: own, ...found } = agents.list().find((a) => a.id === agentIdFrom(id)) ?? ({} as Agent)
        const file = files.get(id)
        return isDeepStrictEqual(found, { ...agent, mind: townMind(), terminal: ownTerminal(), browser: false, instructions: agent.instructions.trim() }) && isDeepStrictEqual(profile.memory.map((n) => n.text), file?.memory ?? []) && cameOver(agents.skills(own), file?.skills.map(([line]) => line) ?? []) && said({ kind: 'agent', id: own }) === (file?.talk.length ?? 0)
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
    photos,
    settings,
    keys,
    links,
    burn,
    library,
    /** The folder that all agents use together. */
    shared: paths.shared,

    /** What could not be read, once. */
    problems: (): string[] => problems.splice(0),

    skills: skillsOf,

    /** The shared skills for `me`. For an agent its own first, and then the shared ones that are on. Never more than 20 are on. */
    listSkills(owner: Owner): Skill[] {
      const off = new Set(offOf(owner))
      const places: Owner[] = owner === 'me' ? ['me'] : [owner, 'me']
      const all = places.flatMap((place) => skillsOf(place).list().filter(({ id }) => owner === 'me' || place !== 'me' || !me.skillsOff.includes(id)).map((one) => ({ ...one, place })))
      let on = 0
      return all.map(({ place, id, name, about }) => ({ place, id, name, about, on: !off.has(offName(owner, place, id)) && (owner === 'me' || on++ < limits.skillsOn) }))
    },

    /** False when the agent has as many skills on as it may have. */
    toggleSkill(owner: Owner, place: Owner, id: string, on: boolean): boolean {
      if ((owner === 'me' && place !== 'me') || (owner !== 'me' && place !== 'me' && place !== owner) || !skillsOf(place).has(id)) throw new Error('No such skill')
      if (on && owner !== 'me' && this.listSkills(owner).filter((one) => one.on).length >= limits.skillsOn) return false
      turn(owner, offName(owner, place, id), on)
      return true
    },

    /** Copies a skill folder in. It stays off until you turn it on. */
    copySkill(place: Owner, source: string): string {
      const id = skillsOf(place).copy(source)
      turn(place, offName(place, place, id), false)
      return id
    },

    /** You removed or changed a memory: a running conversation may still hold the old text, so the agent is told with the next message. */
    unlearn(agent: string, text: string, back = false): void {
      const { talk } = agents.brief(agent)
      const [short, rest] = [text.slice(0, 300), talk.forgot]
      if (talk.session) agents.keepTalk(agent, { ...talk, forgot: back ? rest.filter((one) => one !== short) : [...rest.filter((one) => one !== short), short].slice(-20) })
    },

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
        if (agent) {
          transaction(db, () => channels.returnAgent(id))
          library.scan(id)
        }
        return agent ?? []
      })
      burn.keep(used())
      return { agents: back, channels: channels.list() }
    },

    readMessages(thread: Thread, before: number | null): { messages: Message[]; more: boolean } {
      checkThread(thread)
      return messages.list(thread, before)
    },

    /** The last thing said in every chat of the user. Long texts are cut. */
    latestMessages: (): { id: string; message: Message }[] => [...agents.list().map(({ id }) => ({ kind: 'agent', id }) as const), ...channels.list().map(({ id }) => ({ kind: 'channel', id }) as const)].flatMap((thread) => {
      const message = messages.last(thread)
      return message ? [{ id: thread.id, message: { ...message, text: message.text.slice(0, limits.line) } }] : []
    }),

    /** `used` is what the answer cost to make. It is shown with the message from now on. */
    addMessage(thread: Thread, line: Line, extra: Extra = {}, used?: Omit<Used, 'message' | 'chain' | 'kind'>): Message {
      checkThread(thread)
      return transaction(db, () => {
        const id = messages.add(thread, line, Date.now(), extra)
        if (used) records.use({ ...used, message: id, chain: extra.chain ?? null, kind: 'answer' })
        return messages.get(id)
      })
    },

    say(thread: Thread, text: string, files: Sending[] = []): Message {
      checkThread(thread)
      const home = thread.kind === 'channel' ? paths.shared : agents.workspace(thread.id)
      const kept = keepFiles(home, files)
      try {
        return this.addMessage(thread, { who: 'player', name: 'You', text }, { files: kept })
      } catch (error) {
        dropFiles(home, kept)
        throw error
      }
    },

    pictures: (said: number[]): { path: string; data: Uint8Array }[] => messages.pictures(said, limits.files),
    picture: (id: number): Uint8Array | null => messages.picture(id),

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
      burn.count(town.load())
      console.log(`Imported the town from browser storage: ${old.residents.length} agents, ${old.channels.length} channels`)
      return 'done'
    },

    close: (): void => {
      library.close()
      db.close()
    }
  }
}
export { shared }
export type Store = ReturnType<typeof openStore>
