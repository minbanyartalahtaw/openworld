import { type Channel, type Kind, type Line, type Mine, type Profile, type SavedAgent, type Time, type TownSnapshot, times } from '../../../shared/town'
import { type Plan, fits, grow, now, openSpot, pack, putAway, room, settleAt, sites, townPlan, unpack } from '../world/plan'
import { agents } from '../world/style/looks'
import type { Look } from '../world/style/types'
import { Saver } from './saver'
import { localTownStore } from './store'

export const tones = ['#f0503f', '#ffb21e', '#20b978', '#2f9df4', '#9b5cf0', '#ff7fb6', '#22b8c4', '#8a5cd8', '#e8792b', '#7ba82a']
export interface Resident extends Look { slot: number; instructions: string }
export const limit = room
export const residents: Resident[] = []
export const channels: Channel[] = []
export const most = 12
export const mine: Mine = { notes: [], skills: [], tasks: [], color: '#3f6fe0' }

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

export const blankAgent = (slot: number): Resident => {
  const count = (test: (r: Resident) => boolean) => residents.filter(test).length
  const base = [...agents].sort((a, b) => count((r) => r.kind === a.kind) - count((r) => r.kind === b.kind))[0]
  const color = [...tones].sort((a, b) => count((r) => r.color === a) - count((r) => r.color === b))[0]
  return { ...base, id: `a-${Date.now().toString(36)}`, name: '', trait: 'Your agent', color, slot, instructions: '' }
}
export const reshape = (look: Resident, kind: Kind) => {
  const { tool, skin, hair, wide } = agents.find((a) => a.kind === kind)!
  Object.assign(look, { kind, tool, skin, hair, wide })
}
export const saveAgent = (draft: Resident) => {
  const old = residents.find((r) => r.id === draft.id)
  if (old) return Boolean(Object.assign(old, draft))
  if (ownerAt(draft.slot) || residents.length >= limit) return false
  if (now.plan.away.has(`h${draft.slot}`) && !seat(now.plan, `h${draft.slot}`)) return false
  residents.push(draft)
  residents.sort((a, b) => a.slot - b.slot)
  settleSpots(now.plan)
  return true
}

let profiles = new Map<string, Profile>()
export const profileOf = (look: Look) => {
  if (!profiles.has(look.id)) profiles.set(look.id, structuredClone<Profile>({
    memory: [], skills: [], tasks: [], routines: [],
    switches: [['Remember our talks', true], ['Ask me before sending', true], ['Work while I am away', false]]
  }))
  return profiles.get(look.id)!
}

export const channelsOf = (id: string) => channels.filter((c) => c.members.includes(id))
export const nameOf = (id: string | null) => residents.find((r) => r.id === id)?.name

export const dropAgents = (ids: string[]) => {
  const gone = residents.map((look) => ({ look, file: profiles.get(look.id) })).filter(({ look }) => ids.includes(look.id))
  const before = channels.map((channel) => ({ channel, members: [...channel.members], lead: channel.lead }))
  residents.splice(0, residents.length, ...residents.filter((r) => !ids.includes(r.id)))
  for (const id of ids) profiles.delete(id)
  for (const c of channels) {
    c.members = c.members.filter((m) => !ids.includes(m))
    if (!c.lead || !c.members.includes(c.lead)) c.lead = c.members[0] ?? null
  }
  settleSpots(now.plan)
  return () => {
    const back = new Set<string>()
    for (const { look, file } of gone) {
      const slot = ownerAt(look.slot) ? freeSlot() : look.slot
      if (slot === undefined) continue
      residents.push({ ...look, slot })
      if (file) profiles.set(look.id, file)
      back.add(look.id)
    }
    residents.sort((a, b) => a.slot - b.slot)
    for (const { channel, members, lead } of before) {
      const missing = members.filter((m) => back.has(m) && !channel.members.includes(m))
      channel.members = [...channel.members, ...missing].slice(0, most).sort((a, b) => (members.indexOf(a) + 1 || 99) - (members.indexOf(b) + 1 || 99))
      if (lead && back.has(lead) && channel.members.includes(lead)) channel.lead = lead
    }
    settleSpots(now.plan)
    return back.size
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

export const saveChannel = (draft: Channel) => {
  const old = channels.find((c) => c.id === draft.id)
  if (old) Object.assign(old, draft)
  else channels.push(draft)
  settleSpots(now.plan)
}

export const dropChannel = (id: string) => {
  const at = channels.findIndex((c) => c.id === id)
  const [gone] = channels.splice(at, 1)
  const spot = now.plan.spots.get(id)
  const inTray = now.plan.away.has(id)
  settleSpots(now.plan)
  return () => {
    if (channels.length >= most) return 0
    gone.members = gone.members.filter((m) => nameOf(m))
    if (!gone.lead || !gone.members.includes(gone.lead)) gone.lead = gone.members[0] ?? null
    channels.splice(at, 0, gone)
    if (inTray) now.plan.away.add(id)
    else if (spot && fits(now.plan, id, spot.x, spot.z).every((c) => c.ok)) now.plan.spots.set(id, spot)
    settleSpots(now.plan)
    return 1
  }
}

export const snapshot = (): TownSnapshot => ({
  version: 1, map: pack(now.plan), mine, library, time: clock.time,
  residents: residents.map(({ id, kind, name, color, trait, slot, instructions }) => ({ id, kind, name, color, trait, slot, instructions })),
  channels, profiles: [...profiles]
})

const text = (...list: unknown[]) => list.every((v) => typeof v === 'string')
const tone = (v: string) => /^#[0-9a-f]{6}$/i.test(v)
const unique = (list: unknown[]) => new Set(list).size === list.length
const talkOk = (talk: Line[]) => Array.isArray(talk) && talk.every((t) => text(t.who, t.name, t.text))
const agentOk = (r: SavedAgent) => agents.some((a) => a.kind === r.kind) && text(r.id, r.name, r.trait, r.instructions) && tone(r.color) && Number.isInteger(r.slot) && r.slot >= 0 && r.slot < room
const profileOk = (f: Profile) => [f.switches, f.memory, f.skills, f.tasks, f.routines].every(Array.isArray) && talkOk(f.talk ?? [])

/** Fills the town from a snapshot. A damaged one, whatever its type claims, leaves the town empty and returns false. */
const fill = (saved: TownSnapshot) => {
  try {
    const people = saved.residents.map(({ id, kind, name, color, trait, slot, instructions }): Resident => ({ ...agents.find((a) => a.kind === kind)!, id, name, color, trait, slot, instructions }))
    const groups = saved.channels.map(({ id, name, about, color, members, lead, talk }): Channel => ({ id, name, about, color, members, lead, talk }))
    const files = new Map(saved.profiles)
    const { notes, skills, tasks, color } = saved.mine
    // The version number comes from a file, so it can be anything.
    if ((saved.version as number) !== 1 || people.length > room || groups.length > most) return false
    if (!saved.residents.every(agentOk) || !unique(people.map((p) => p.slot)) || !unique(people.map((p) => p.id))) return false
    if (!groups.every((c) => text(c.id, c.name, c.about) && /^c-[\w-]+$/.test(c.id) && tone(c.color) && talkOk(c.talk) && c.members.length <= most && c.members.every((m) => people.some((p) => p.id === m)))) return false
    if (![...files.values()].every(profileOk)) return false
    if (!text(...notes, ...skills, ...tasks.map(([t]) => t)) || !tone(color)) return false
    now.plan = unpack(saved.map) ?? townPlan()
    Object.assign(mine, { notes, skills, tasks: tasks.map(([t, done]) => [t, done]), color })
    library.samples = saved.library.samples
    clock.time = times.find((t) => t === saved.time) ?? 'morning'
    residents.splice(0, residents.length, ...people)
    channels.splice(0, channels.length, ...groups)
    profiles = files
    return true
  } catch {
    return false
  }
}

/** Call once at the start, before the town is drawn. */
export const restore = (saved: TownSnapshot | null) => {
  const done = saved !== null && fill(saved)
  settleSpots(now.plan)
  return done
}

export const saver = new Saver(localTownStore, snapshot)
export const save = () => saver.save()
