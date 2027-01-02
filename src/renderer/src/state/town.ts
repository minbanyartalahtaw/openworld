import { type Agent, type AgentKind, type Channel, type Look, type MapSnapshot, type Mind, type Mine, type Note, type Profile, type Terminal, type Time, agentKinds, limits, newProfile, townMind } from '../../../shared/town'
import { mayWear } from './purse'
import { Saver, part } from './saver'
import { type Saved, api } from './store'
import { newTerminal } from './terminal'

export const tones = ['#f0503f', '#ffb21e', '#20b978', '#2f9df4', '#9b5cf0', '#ff7fb6', '#22b8c4', '#8a5cd8', '#e8792b', '#7ba82a']
export interface Resident extends Look { kind: AgentKind; slot: number; instructions: string; mind: Mind; terminal: Terminal; browser: boolean }
export const limit = limits.agents
export const residents: Resident[] = []
export const channels: Channel[] = []
export const most = limits.channels
export const mine: Mine & { color: string } = { notes: [], tasks: [], hero: 'player', color: '#3f6fe0' }

export const clock: { time: Time } = { time: 'morning' }

export const ownerAt = (slot: number) => residents.find((r) => r.slot === slot)
/** Agent names are unique, however they are capitalised. */
export const nameTaken = (name: string, self?: string) => residents.some((r) => r.id !== self && r.name.toLowerCase() === name.trim().toLowerCase())
/**
 * The map of the town, as far as agents and channels need it. The town sets it (`world/homes.ts`), so
 * nothing here depends on how houses are placed or drawn.
 */
export interface Land {
  /** A free house number. Undefined when the town is full. */
  free: () => number | undefined
  /** Makes sure a house has a place on the map. Answers how to take that back, or null without room. */
  open: (slot: number) => (() => void) | null
  /** Agents or channels came or went. */
  settle: () => void
  /** Remembers where a channel is, before it goes. Answers how to put it back there. */
  mark: (channel: string) => () => void
  /** What to tell about a new house or group without a street at its door. Empty when it has one. */
  note: (ref: string) => string
  map: () => MapSnapshot
  /** Takes over a saved map. False when there is none, or none that makes sense. */
  load: (map: MapSnapshot | null) => boolean
}
let land: Land
export const setLand = (next: Land) => { land = next }
export const freeSlot = () => land.free()
export const streetNote = (ref: string) => land.note(ref)
/** More street was bought: houses that wait for one get it. */
export const growTown = () => land.settle()

/** A new agent to fill in. Main gives it an id when it is saved. */
export const blankAgent = (slot: number): Resident => {
  const count = (test: (r: Resident) => boolean) => residents.filter(test).length
  const kind = agentKinds.filter(mayWear).sort((a, b) => count((r) => r.kind === a) - count((r) => r.kind === b))[0]
  const color = [...tones].sort((a, b) => count((r) => r.color === a) - count((r) => r.color === b))[0]
  return { kind, id: '', name: '', trait: 'Your agent', color, slot, instructions: '', mind: townMind(), terminal: newTerminal(), browser: false }
}
const profiles = new Map<string, Profile>()
export const profileOf = (look: Look) => {
  if (!profiles.has(look.id)) profiles.set(look.id, newProfile())
  return profiles.get(look.id)!
}
const moveIn = ({ id, kind, name, color, trait, slot, instructions, mind, terminal, browser, profile }: Agent) => {
  const resident: Resident = { kind, id, name, color, trait, slot, instructions, mind, terminal, browser }
  residents.push(resident)
  residents.sort((a, b) => a.slot - b.slot)
  profiles.set(id, profile)
  return resident
}

/** Saves a changed agent, or makes a new one. Null when the map or the town has no room for it. */
export const saveAgent = async (draft: Resident): Promise<Resident | null> => {
  const { kind, name, color, trait, slot, instructions, mind, terminal, browser } = draft
  if (ownerAt(slot) || residents.length >= limit) return null
  const shut = land.open(slot)
  if (!shut) return null
  try {
    const fresh = moveIn(await api().agents.create({ kind, name, color, trait, slot, instructions, mind, terminal, browser }))
    land.settle()
    return fresh
  } catch (error) {
    shut()
    throw error
  }
}

export const channelsOf = (id: string) => channels.filter((c) => c.members.includes(id))
export const nameOf = (id: string | null) => residents.find((r) => r.id === id)?.name
/** Takes over the channels as main has them. Channels we know stay the same objects. */
const takeChannels = (list: Channel[]) => {
  channels.splice(0, channels.length, ...list.map((c) => Object.assign(channels.find((o) => o.id === c.id) ?? {}, c)))
}

/** Takes something back. Answers how much came back. */
export type Undo = () => Promise<number>

/** Deletes agents with their houses and channel seats. */
export const dropAgents = async (ids: string[]): Promise<Undo> => {
  const gone = residents.filter((r) => ids.includes(r.id))
  // The trash must get the agents with their last changes.
  await saver.flush()
  takeChannels(await api().agents.delete({ ids }))
  residents.splice(0, residents.length, ...residents.filter((r) => !ids.includes(r.id)))
  for (const id of ids) profiles.delete(id)
  land.settle()
  return async () => {
    const wanted = gone.flatMap(({ id, slot }) => {
      const free = ownerAt(slot) ? freeSlot() : slot
      return free === undefined ? [] : [{ id, slot: free }]
    })
    const back = await api().agents.restore({ agents: wanted })
    back.agents.forEach(moveIn)
    takeChannels(back.channels)
    land.settle()
    return back.agents.length
  }
}

/** Puts a note in its place in a list, instead of the one with the same id. */
export const putNote = <T extends Note>(list: T[], note: T) => {
  const at = list.findIndex((n) => n.id === note.id)
  if (at < 0) list.push(note)
  else list[at] = note
  list.sort((a, b) => (a.id < b.id ? -1 : 1))
}
/** Adds a note to your notes, or changes the one with this id. */
export const saveNote = async (id: string | null, text: string) => putNote(mine.notes, await (id ? api().notes.update({ id, text }) : api().notes.add({ text })))
export const dropNote = async (id: string): Promise<Undo> => {
  await api().notes.remove({ id })
  mine.notes.splice(mine.notes.findIndex((n) => n.id === id), 1)
  return async () => {
    putNote(mine.notes, await api().notes.restore({ id }))
    return 1
  }
}

/** An agent changed its own instructions, after you allowed it. Answers what they were before. */
export const hearInstructions = (id: string, instructions: string) => {
  const agent = residents.find((r) => r.id === id)
  const before = agent?.instructions ?? ''
  if (agent) agent.instructions = instructions
  return before
}

/** Saves a changed channel, or makes a new one when it has no id yet. */
export const saveChannel = async ({ id, name, about, color, style, members, lead }: Channel): Promise<Channel> => {
  const fields = { name, about, color, style, members, lead }
  const saved = id ? await api().channels.update({ id, ...fields }) : await api().channels.create(fields)
  const old = channels.find((c) => c.id === saved.id)
  if (old) Object.assign(old, saved)
  else channels.push(saved)
  land.settle()
  return old ?? saved
}

export const dropChannel = async (id: string): Promise<Undo> => {
  await api().channels.delete({ id })
  const at = channels.findIndex((c) => c.id === id)
  channels.splice(at, 1)
  const putBack = land.mark(id)
  land.settle()
  return async () => {
    if (channels.length >= most) return 0
    channels.splice(at, 0, await api().channels.restore({ id }))
    putBack()
    land.settle()
    return 1
  }
}

/** Fills the town at the start, before it is drawn. False when there was no map, or none that makes sense. */
export const restore = ({ town, me, agents: people, channels: groups }: Saved) => {
  const known = land.load(town && town.map)
  residents.splice(0)
  profiles.clear()
  people.forEach(moveIn)
  takeChannels(groups)
  Object.assign(mine, me, town && { color: town.color })
  clock.time = town?.time ?? 'morning'
  land.settle()
  saver.settle(known ? [] : ['town'])
  return known
}

/**
 * What saves itself after `save()`: the map, your tasks and the details of agents. Making and deleting
 * things, notes, memories, skills and messages are not here; they go to main at once.
 */
export const saver = new Saver(() => [
  part('town', { map: land.map(), time: clock.time, color: mine.color }, (_, town) => api().town.save(town)),
  part('me', { tasks: mine.tasks, hero: mine.hero }, (_, lists) => api().me.save(lists)),
  ...residents.map((r) => {
    const { switches, tasks, routines } = profileOf(r)
    return part(r.id, { kind: r.kind, name: r.name, color: r.color, trait: r.trait, instructions: r.instructions, mind: r.mind, terminal: r.terminal, browser: r.browser, switches, tasks, routines }, (changes) => api().agents.update({ id: r.id, changes }))
  })
])
export const save = () => saver.save()
