import { channels, ownerAt, residents, setLand } from '../state/town'
import { type Plan, doorway, fits, grow, now, openSpot, pack, placed, putAway, room, settleAt, sites, sizeOf, spotOf, taken, townPlan, unpack } from './plan'

/** Which houses and channels have which place on the map. */
const free = () => {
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
const streetNote = (ref: string) => {
  const { plan } = now
  if (!placed(plan, ref) || doorway(plan, ref, spotOf(plan, ref), 0, 1, sizeOf(ref), taken(plan))) return ''
  return plan.own || plan.fed.has(ref) ? ' No street yet. Draw one in Layout.' : ' No street yet: too few squares left. Buy more of that street in the Shop.'
}
export const clearPlan = (plan: Plan) => {
  for (const ref of [...Object.keys(sites), ...plan.homes.map((_, i) => `h${i}`), ...channels.map((c) => c.id)]) putAway(plan, ref)
  Object.assign(plan, { roads: new Map(), decor: new Map(), fed: new Set(), auto: false, own: true })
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
    if (grow(plan, ref)) plan.fed.add(ref)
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

setLand({
  free,
  open: (slot) => {
    const home = `h${slot}`
    if (!now.plan.away.has(home)) return () => {}
    return seat(now.plan, home) ? () => putAway(now.plan, home) : null
  },
  settle: () => settleSpots(now.plan),
  mark: (channel) => {
    const spot = now.plan.spots.get(channel)
    const inTray = now.plan.away.has(channel)
    return () => {
      if (inTray) now.plan.away.add(channel)
      else if (spot && fits(now.plan, channel, spot.x, spot.z).every((c) => c.ok)) now.plan.spots.set(channel, spot)
    }
  },
  note: streetNote,
  map: () => pack(now.plan),
  load: (map) => {
    const plan = map && unpack(map)
    now.plan = plan ?? townPlan()
    return plan !== null
  }
})
