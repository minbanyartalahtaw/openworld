import { type Agent, type AgentKind, type Channel, type Kind, type Mine, type Note, type Profile, type Time, limits, newProfile } from '../../../shared/town'
import type { NoteOwner } from '../../../shared/ipc'
import { type Plan, fits, grow, now, openSpot, pack, putAway, room, settleAt, sites, townPlan, unpack } from '../world/plan'
import { agents } from '../world/style/looks'
import type { Look } from '../world/style/types'
import { Saver, part } from './saver'
import { type Saved, api } from './store'

export const tones = ['#f0503f', '#ffb21e', '#20b978', '#2f9df4', '#9b5cf0', '#ff7fb6', '#22b8c4', '#8a5cd8', '#e8792b', '#7ba82a']
export interface Resident extends Look { slot: number; instructions: string }
export const limit = limits.agents
export const residents: Resident[] = []
export const channels: Channel[] = []
export const most = limits.channels
export const mine: Mine & { color: string } = { notes: [], skills: [], tasks: [], color: '#3f6fe0' }

export const library = { samples: false }
export const clock: { time: Time } = { time: 'morning' }

export const ownerAt = (slot: number) => residents.find((r) => r.slot === slot)
/** Agent names are unique, however they are capitalised. */
export const nameTaken = (name: string, self?: string) => residents.some((r) => r.id !== self && r.name.toLowerCase() === name.trim().toLowerCase())
export const freeSlot = () => {
  const open = Array.from({ length: room }, (_, i) => i).filter((i) => !ownerAt(i))
  return open.find((i) => !now.plan.away.has(`h${i}`)) ?? open[0]
}
export const trayOf = (plan: Plan) => [...Object.keys(sites), ...residents.map((r) => `h${r.slot}`), ...channels.map((c) => c.id)].filter((ref) => plan.away.has(ref))
const seat = (plan: Plan, ref: string) => {
  const spot = openSpot(plan, ref)
  if (!spot) return false
  settleAt(plan, ref, spot)
  if (!plan.own) grow(plan, ref)
  return true
}
export const seatAll = (plan: Plan) => {
  const list = trayOf(plan)
  const big = (ref: string) => (ref in sites ? 0 : ref.startsWith('c-') ? 1 : 2)
  for (const ref of [...list].sort((a, b) => big(a) - big(b))) seat(plan, ref)
  return trayOf(plan).length
}
export const clearPlan = (plan: Plan) => {
  for (const ref of [...Object.keys(sites), ...plan.homes.map((_, i) => `h${i}`), ...channels.map((c) => c.id)]) putAway(plan, ref)
  Object.assign(plan, { roads: new Map(), decor: new Map(), fed: new Set(), auto: false, own: true })
}

/** A new agent to fill in. Main gives it an id when it is saved. */
export const blankAgent = (slot: number): Resident => {
  const count = (test: (r: Resident) => boolean) => residents.filter(test).length
  const base = [...agents].sort((a, b) => count((r) => r.kind === a.kind) - count((r) => r.kind === b.kind))[0]
  const color = [...tones].sort((a, b) => count((r) => r.color === a) - count((r) => r.color === b))[0]
  return { ...base, id: '', name: '', trait: 'Your agent', color, slot, instructions: '' }
}
export const reshape = (look: Resident, kind: Kind) => {
  const { tool, skin, hair, wide } = agents.find((a) => a.kind === kind)!
  Object.assign(look, { kind, tool, skin, hair, wide })
}
const profiles = new Map<string, Profile>()
export const profileOf = (look: Look) => {
  if (!profiles.has(look.id)) profiles.set(look.id, newProfile())
  return profiles.get(look.id)!
}
const moveIn = ({ id, kind, name, color, trait, slot, instructions, profile }: Agent) => {
  const resident: Resident = { ...agents.find((a) => a.kind === kind)!, id, name, color, trait, slot, instructions }
  residents.push(resident)
  residents.sort((a, b) => a.slot - b.slot)
  profiles.set(id, profile)
  return resident
}

/** Saves a changed agent, or makes a new one. Null when the map or the town has no room for it. */
export const saveAgent = async (draft: Resident): Promise<Resident | null> => {
  const old = residents.find((r) => r.id === draft.id)
  if (old) return Object.assign(old, draft)
  const { kind, name, color, trait, slot, instructions } = draft
  if (ownerAt(slot) || residents.length >= limit) return null
  const home = `h${slot}`
  const stored = now.plan.away.has(home)
  if (stored && !seat(now.plan, home)) return null
  try {
    const fresh = moveIn(await api().agents.create({ kind: kind as AgentKind, name, color, trait, slot, instructions }))
    settleSpots(now.plan)
    return fresh
  } catch (error) {
    if (stored) putAway(now.plan, home)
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
  settleSpots(now.plan)
  return async () => {
    const wanted = gone.flatMap(({ id, slot }) => {
      const free = ownerAt(slot) ? freeSlot() : slot
      return free === undefined ? [] : [{ id, slot: free }]
    })
    const back = await api().agents.restore({ agents: wanted })
    back.agents.forEach(moveIn)
    takeChannels(back.channels)
    settleSpots(now.plan)
    return back.agents.length
  }
}

const notesOf = (owner: NoteOwner) => (owner === 'me' ? mine.notes : profiles.get(owner)?.memory ?? [])
const putNote = (owner: NoteOwner, note: Note) => {
  notesOf(owner).push(note)
  notesOf(owner).sort((a, b) => (a.id < b.id ? -1 : 1))
}
/** Adds a note to your Study, or a memory to an agent. */
export const addNote = async (owner: NoteOwner, text: string) => putNote(owner, await api().notes.add({ owner, text }))
export const dropNote = async (owner: NoteOwner, id: string): Promise<Undo> => {
  await api().notes.remove({ owner, id })
  const list = notesOf(owner)
  list.splice(list.findIndex((n) => n.id === id), 1)
  return async () => {
    putNote(owner, await api().notes.restore({ owner, id }))
    return 1
  }
}

export const settleSpots = (plan: Plan) => {
  const gone = (ref: string) => ref.startsWith('c-') && !channels.some((c) => c.id === ref)
  for (const id of plan.spots.keys()) if (gone(id)) plan.spots.delete(id)
  for (const ref of plan.away) if (gone(ref)) plan.away.delete(ref)
  if (plan.auto) {
    const { roads, decor } = townPlan()
    Object.assign(plan, { roads, decor, fed: new Set() })
  }
  const feed = (ref: string) => {
    if (plan.own || plan.away.has(ref) || plan.fed.has(ref)) return
    grow(plan, ref)
    plan.fed.add(ref)
  }
  for (const ref of plan.fed) if (!(ref in sites) && !plan.spots.has(ref) && !residents.some((r) => `h${r.slot}` === ref)) plan.fed.delete(ref)
  feed('library')
  for (const { slot } of residents) feed(`h${slot}`)
  for (const { id } of channels) {
    if (plan.away.has(id)) continue
    const spot = plan.spots.get(id) ?? openSpot(plan, id)
    if (!spot) continue
    plan.spots.set(id, spot)
    feed(id)
  }
}

/** Saves a changed channel, or makes a new one when it has no id yet. */
export const saveChannel = async ({ id, name, about, color, members, lead }: Channel): Promise<Channel> => {
  const fields = { name, about, color, members, lead }
  const saved = id ? await api().channels.update({ id, ...fields }) : await api().channels.create(fields)
  const old = channels.find((c) => c.id === saved.id)
  if (old) Object.assign(old, saved)
  else channels.push(saved)
  settleSpots(now.plan)
  return old ?? saved
}

export const dropChannel = async (id: string): Promise<Undo> => {
  await api().channels.delete({ id })
  const at = channels.findIndex((c) => c.id === id)
  channels.splice(at, 1)
  const spot = now.plan.spots.get(id)
  const inTray = now.plan.away.has(id)
  settleSpots(now.plan)
  return async () => {
    if (channels.length >= most) return 0
    channels.splice(at, 0, await api().channels.restore({ id }))
    if (inTray) now.plan.away.add(id)
    else if (spot && fits(now.plan, id, spot.x, spot.z).every((c) => c.ok)) now.plan.spots.set(id, spot)
    settleSpots(now.plan)
    return 1
  }
}

/** Fills the town at the start, before it is drawn. False when there was no map, or none that makes sense. */
export const restore = ({ town, me, agents: people, channels: groups }: Saved) => {
  const plan = town && unpack(town.map)
  now.plan = plan ?? townPlan()
  residents.splice(0)
  profiles.clear()
  people.forEach(moveIn)
  takeChannels(groups)
  Object.assign(mine, me, town && { color: town.color })
  library.samples = town?.samples ?? false
  clock.time = town?.time ?? 'morning'
  settleSpots(now.plan)
  saver.settle(plan ? [] : ['town'])
  return plan !== null
}

/**
 * What saves itself after `save()`: the map, your lists and the details of agents. Making and deleting
 * things, notes and messages are not here; they go to main at once.
 */
export const saver = new Saver(() => [
  part('town', { map: pack(now.plan), time: clock.time, color: mine.color, samples: library.samples }, (_, town) => api().town.save(town)),
  part('me', { skills: mine.skills, tasks: mine.tasks }, (_, lists) => api().me.save(lists)),
  ...residents.map((r) => {
    const { switches, skills, tasks, routines } = profileOf(r)
    return part(r.id, { kind: r.kind as AgentKind, name: r.name, color: r.color, trait: r.trait, instructions: r.instructions, switches, skills, tasks, routines }, (changes) => api().agents.update({ id: r.id, changes }))
  })
])
export const save = () => saver.save()
