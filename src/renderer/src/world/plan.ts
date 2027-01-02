import { isStreet, packOf } from '../../../shared/supplies'
import { type Decor, type MapSnapshot, type Site, type Spot, type Street, decorNames, streetNames } from '../../../shared/town'
import { leftOf } from '../state/purse'
import { type V2, random } from './style/shapes'

export const cell = 2
export const cols = 80
export const rows = 64
export const room = 100
export const reach = 5
/** A new town is made for this many houses. The user buys what a bigger one needs. */
export const starters = 10

export const streets = Object.fromEntries(streetNames.map((item) => [item, packOf(item).name])) as Record<Street, string>
export { isStreet }
export const decors = Object.fromEntries(decorNames.map((item) => [item, packOf(item).name])) as Record<Decor, string>
export const sites = { mine: 4, library: 4 } satisfies Record<Site, number>
export type Rect = [number, number, number, number]
export interface Plan { roads: Map<number, Street>; decor: Map<number, Decor>; homes: Spot[]; sites: Record<Site, Spot>; spots: Map<string, Spot>; auto: boolean; own: boolean; fed: Set<string>; away: Set<string> }

export const key = (i: number, j: number) => j * cols + i
export const cellAt = (x: number, z: number): V2 => [Math.floor(x / cell) + cols / 2, Math.floor(z / cell) + rows / 2]
export const middle = (k: number): V2 => [((k % cols) - cols / 2 + 0.5) * cell, (Math.floor(k / cols) - rows / 2 + 0.5) * cell]
export const inside = (i: number, j: number) => i >= 0 && j >= 0 && i < cols && j < rows
export const sizeOf = (ref: string) => sites[ref as Site] ?? (ref.startsWith('c-') ? 4 : 2)
export const spotOf = (plan: Plan, ref: string): Spot => plan.sites[ref as Site] ?? plan.spots.get(ref) ?? plan.homes[Number(ref.slice(1))]
export const placed = (plan: Plan, ref: string) => !plan.away.has(ref) && Boolean(spotOf(plan, ref))
export const settleAt = (plan: Plan, ref: string, spot: Spot) => {
  if (ref.startsWith('c-')) plan.spots.set(ref, { ...spot })
  else Object.assign(spotOf(plan, ref), spot)
  plan.away.delete(ref)
}
export const putAway = (plan: Plan, ref: string) => {
  plan.spots.delete(ref)
  plan.away.add(ref)
}

export const cellsOf = (x: number, z: number, size: number) => {
  const [i, j] = cellAt(x, z)
  return Array.from({ length: size * size }, (_, n): V2 => [i - size / 2 + (n % size), j - size / 2 + Math.floor(n / size)])
}

export const taken = (plan: Plan) => {
  const map = new Map<number, string>()
  const put = (ref: string) => {
    if (plan.away.has(ref)) return
    const { x, z } = spotOf(plan, ref)
    for (const [i, j] of cellsOf(x, z, sizeOf(ref))) map.set(key(i, j), ref)
  }
  plan.homes.forEach((_, i) => put(`h${i}`))
  for (const site of Object.keys(sites)) put(site)
  for (const ref of plan.spots.keys()) put(ref)
  return map
}

/** The squares a building needs when you put it somewhere by hand. Only other buildings and the edge are in its way. `gone`: a street or a decoration there makes room. */
export const landing = (plan: Plan, ref: string, x: number, z: number, busy = taken(plan)) => cellsOf(x, z, sizeOf(ref)).map(([i, j]) => {
  const k = key(i, j)
  const there = busy.get(k)
  return { i, j, ok: i > 0 && j > 0 && i < cols - 1 && j < rows - 1 && (there ?? ref) === ref, gone: !there && (plan.roads.has(k) || plan.decor.has(k)) }
})
/** The same for places the app finds by itself: it never builds on a street. */
export const fits = (plan: Plan, ref: string, x: number, z: number, busy = taken(plan)) => landing(plan, ref, x, z, busy).map(({ i, j, ok }) => ({ i, j, ok: ok && !plan.roads.has(key(i, j)) }))
/** Puts a building down and takes away the streets and decorations under it. */
export const buildAt = (plan: Plan, ref: string, spot: Spot) => {
  settleAt(plan, ref, spot)
  for (const c of cellsOf(spot.x, spot.z, sizeOf(ref))) {
    plan.roads.delete(key(...c))
    plan.decor.delete(key(...c))
  }
}

export const place = ({ x, z, turn }: Spot, [a, b]: V2): V2 => {
  const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][turn]
  return [x + a * c + b * s, z - a * s + b * c]
}

export const doorway = (plan: Plan, ref: string, spot: Spot, lane: number, wide: number, from: number, busy: Map<number, string>): { rect: Rect; street: Street } | null => {
  const size = sizeOf(ref)
  for (let n = 0; n < reach; n++) {
    const [i, j] = cellAt(...place(spot, [lane, size + 1 + n * 2]))
    const other = busy.get(key(i, j))
    const street = plan.roads.get(key(i, j))
    if (street) {
      const [a, b] = [place(spot, [lane - wide, from]), place(spot, [lane + wide, size + n * 2])]
      return { rect: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])], street }
    }
    if ((other && other !== ref) || !inside(i, j)) return null
  }
  return null
}

export const openSpot = (now: Plan, ref: string): Spot | null => {
  const plan: Plan = { ...now, roads: now.own ? now.roads : new Map([...routes, ...now.roads]) }
  const busy = taken(plan)
  const kept: Rect[] = []
  for (const other of new Set(busy.values())) {
    const way = doorway(plan, other, spotOf(plan, other), 0, 1, sizeOf(other), busy)
    if (way) kept.push(way.rect)
  }
  const { x: px, z: pz } = plan.sites.mine
  const size = sizeOf(ref)
  const list = Array.from({ length: (cols + 1) * (rows + 1) }, (_, n): V2 => [((n % (cols + 1)) - cols / 2) * cell, (Math.floor(n / (cols + 1)) - rows / 2) * cell]).sort((a, b) => Math.hypot(a[0] - px, a[1] - pz) - Math.hypot(b[0] - px, b[1] - pz))
  const clear = (x: number, z: number, wide: number) => cellsOf(x, z, wide).every(([i, j]) => !busy.has(key(i, j)) && !plan.roads.has(key(i, j)))
  if (plan.roads.size) for (const gap of [1, 0]) for (const [x, z] of list) {
    if (!fits(plan, ref, x, z, busy).every((c) => c.ok) || kept.some((r) => x + size > r[0] && x - size < r[2] && z + size > r[1] && z - size < r[3])) continue
    if (gap && cellsOf(x, z, size + 2).some(([i, j]) => busy.has(key(i, j)))) continue
    const turn = [0, 1, 2, 3].find((t) => doorway(plan, ref, { x, z, turn: t }, 0, 0.8, size, busy))
    if (turn !== undefined) return { x, z, turn }
  }
  if (!now.own) return null
  const free = list.filter(([x, z]) => fits(plan, ref, x, z, busy).every((c) => c.ok))
  const spot = free.find(([x, z]) => x % 8 === 0 && z % 8 === 0 && clear(x, z, size + 2)) ?? free.find(([x, z]) => clear(x, z, size + 2)) ?? free[0]
  return spot ? { x: spot[0], z: spot[1], turn: 0 } : null
}

const lay = (roads: Map<number, Street>, i0: number, j0: number, i1: number, j1: number, street: Street) => {
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) roads.set(key(i, j), street)
}

const avenues = [3, 21, 39, 57, 75]
const lanes = Array.from({ length: 9 }, (_, k) => 3 + k * 7)
const main = 33
const routes = (() => {
  const roads = new Map<number, Street>()
  for (const [n, j] of lanes.entries()) {
    if (n === 4 || n === 5) {
      lay(roads, 3, j, 22, j + 1, 'sand')
      lay(roads, 57, j, 76, j + 1, 'sand')
    } else lay(roads, 3, j, 76, j + 1, 'sand')
  }
  for (const i of avenues) if (i !== 39) lay(roads, i, 3, i + 1, 60, 'sand')
  lay(roads, 39, 0, 40, 25, 'sand')
  lay(roads, 39, main, 40, 63, 'sand')
  lay(roads, 0, 24, 2, 25, 'sand')
  lay(roads, 77, 24, 79, 25, 'sand')
  lay(roads, 23, main, 56, main + 1, 'sand')
  return roads
})()

/** Leaves only the decorations close to these buildings. */
export const around = (plan: Plan, refs: string[]) => {
  const spots = refs.map((ref) => spotOf(plan, ref))
  for (const k of plan.decor.keys()) {
    const [x, z] = middle(k)
    if (!spots.some((spot) => Math.hypot(spot.x - x, spot.z - z) < 13)) plan.decor.delete(k)
  }
}
export const firstHomes = ['mine', 'library', ...Array.from({ length: starters }, (_, i) => `h${i}`)]

/** Lays a street to a building. Says no when there is not enough street left for it. */
export const grow = (plan: Plan, ref: string) => {
  const spot = spotOf(plan, ref)
  const size = sizeOf(ref)
  const busy = taken(plan)
  const open = (i: number, j: number) => inside(i, j) && !busy.has(key(i, j)) && (routes.has(key(i, j)) || plan.roads.has(key(i, j)))
  const four = ([i, j]: V2): V2[] => [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]
  const good = (at: V2) => four(at).every((c) => open(...c))
  let starts: V2[] = []
  for (let n = 0; n < reach && !starts.length; n++) {
    const [i, j] = cellAt(...place(spot, [0, size + 1 + n * 2]))
    if (busy.has(key(i, j)) || !inside(i, j)) break
    starts = ([[i, j], [i - 1, j], [i, j - 1], [i - 1, j - 1]] as V2[]).filter(good)
  }
  if (starts.length) {
    const back = new Map<number, V2 | null>(starts.map((s) => [key(...s), null]))
    const queue = [...starts]
    let end: V2 | null = null
    for (let n = 0; n < queue.length && !end; n++) {
      const at = queue[n]
      if (four(at).every((c) => plan.roads.has(key(...c)))) end = at
      else for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next: V2 = [at[0] + a, at[1] + b]
        if (back.has(key(...next)) || !good(next)) continue
        back.set(key(...next), at)
        queue.push(next)
      }
    }
    const trail: V2[] = []
    for (let at: V2 | null = end ?? starts[0]; at; at = back.get(key(...at)) ?? null) trail.push(at)
    const [i, j] = trail.at(-1)!
    for (const n of [-1, 1]) {
      const side: V2 = spot.turn % 2 ? [i, j + n] : [i + n, j]
      if (good(side)) trail.push(side)
    }
    const fresh = new Set(trail.flatMap(four).map((c) => key(...c)).filter((k) => !plan.roads.has(k)))
    const joined = (end && plan.roads.get(key(...end))) ?? 'sand'
    if (leftOf(joined, plan.roads) < fresh.size) return false
    for (const k of fresh) {
      plan.decor.delete(k)
      plan.roads.set(k, joined)
    }
  }
  if (!ref.startsWith('h')) return true
  for (const [name, x, z] of [['lamp', 3, 3], ['flower', -3, 1]] as [Decor, number, number][]) {
    const k = key(...cellAt(...place(spot, [x, z])))
    if (!plan.roads.has(k) && !busy.has(k) && !plan.decor.has(k) && leftOf(name, plan.decor)) plan.decor.set(k, name)
  }
  return true
}

const front = (main - 2 - rows / 2) * cell
const nearby = [-8, 18, -14, 24, -20, 30, -26, -32]
const before = [8, -8, 16, -16, 24, -24, 32, -32]
const booked: Spot = { x: 10, z: -4, turn: 0 }

const addLibrary = (plan: Plan) => {
  if (plan.away.has('mine')) return
  const { x, z, turn } = plan.sites.mine
  const same = plan.auto && x === 0 && z === -4 && !turn && before.every((x, i) => plan.homes[i].x === x && plan.homes[i].z === front && !plan.homes[i].turn)
  if (same) {
    nearby.forEach((x, i) => { plan.homes[i].x = x })
    settleAt(plan, 'library', booked)
    const busy = taken(plan)
    for (const [ref, { x, z }] of plan.spots) if (cellsOf(x, z, sizeOf(ref)).some(([i, j]) => busy.get(key(i, j)) !== ref)) plan.spots.delete(ref)
    return
  }
  const spot = openSpot(plan, 'library')
  if (spot) settleAt(plan, 'library', spot)
}

export const townPlan = (): Plan => {
  const dice = random(41)
  const at = (x: number, z: number): Spot => ({ x, z, turn: 0 })
  const plan: Plan = { roads: new Map(), decor: new Map(), homes: [], spots: new Map(), sites: { mine: at(0, -4), library: { ...booked } }, auto: true, own: false, fed: new Set(), away: new Set() }
  lay(plan.roads, 36, main, 43, main + 1, 'sand')
  for (const x of nearby) plan.homes.push(at(x, front))
  for (let k = 1; k <= 8; k++) for (let b = 0; b < 4; b++) for (let n = 0; n < 4; n++) {
    if (k >= 4 && k <= 6 && (b === 1 || b === 2)) continue
    if ((k === 1 || k === 8) && ((b === 0 && n === 0) || (b === 3 && n === 3))) continue
    plan.homes.push(at((avenues[b] + 4 + n * 4 - cols / 2) * cell, (lanes[k] - 2 - rows / 2) * cell))
  }
  const { x: mx, z: mz } = plan.sites.mine
  plan.homes = plan.homes.map((spot, n) => ({ spot, far: n < 8 ? n - 100 : Math.hypot(spot.x - mx, spot.z - mz) })).sort((a, b) => a.far - b.far).slice(0, room).map(({ spot }) => spot)

  const busy = taken(plan)
  const put = (name: Decor, x: number, z: number) => {
    const k = key(...cellAt(x, z))
    if (!routes.has(k) && !busy.has(k)) plan.decor.set(k, name)
  }
  for (const [name, x, z] of [['lamp', -5, 1], ['lamp', 5, 1], ['lamp', 15, 1], ['flower', 7, 1], ['flower', 13, 1], ['bush', 9, -9], ['oak', 13, -9], ['flower', -3, 1], ['flower', 3, 1], ['oak', -5, -9], ['lime', 5, -9], ['bush', -1, -9], ['flower', 1, 9]] as [Decor, number, number][]) put(name, x, z)
  const walls = new Set([...busy.keys(), ...routes.keys()])
  for (let n = 0, made: V2[] = []; n < 6000 && made.length < 300; n++) {
    const [i, j] = [1 + Math.floor(dice() * (cols - 2)), 1 + Math.floor(dice() * (rows - 2))]
    const [x, z] = middle(key(i, j))
    if (Math.hypot(x - mx, z - mz) < 11 || made.some(([a, b]) => Math.hypot(a - x, b - z) < 5)) continue
    const d = dice()
    const small = [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => walls.has(key(i + a, j + b))))
    if (walls.has(key(i, j))) continue
    made.push([x, z])
    put(small ? (d < 0.4 ? 'flower' : d < 0.75 ? 'bush' : 'rock') : d < 0.26 ? 'oak' : d < 0.48 ? 'lime' : d < 0.68 ? 'pine' : d < 0.78 ? 'bush' : d < 0.94 ? 'flower' : 'rock', x, z)
  }
  around(plan, firstHomes)
  return plan
}

export const pack = (plan: Plan): MapSnapshot => ({
  kind: 'open-world-map', version: 2, auto: plan.auto, own: plan.own, fed: [...plan.fed], away: [...plan.away],
  roads: [...plan.roads], decor: [...plan.decor], homes: plan.homes.map(({ x, z, turn }) => [x, z, turn]), sites: plan.sites, spots: [...plan.spots]
})

/** Turns a saved map back into a plan. Returns null when it is damaged, whatever its type claims. */
export const unpack = (saved: MapSnapshot): Plan | null => {
  try {
    const raw = { ...saved }
    const old = !raw.sites.library
    if (old) Object.assign(raw, { sites: { ...raw.sites, library: booked }, away: [...(raw.away ?? []), 'library'] })
    const good = (s: Spot) => [s.x, s.z, s.turn].every(Number.isInteger) && s.x % 2 === 0 && s.z % 2 === 0 && s.turn >= 0 && s.turn < 4
    const pairs = <T extends string>(list: [number, T][], names: object) => new Map(list.filter(([k, name]) => Number.isInteger(k) && k >= 0 && k < cols * rows && Object.hasOwn(names, name)))
    const plan: Plan = {
      roads: pairs<Street>(raw.roads, streets), decor: pairs<Decor>(raw.decor, decors),
      homes: raw.homes.map(([x, z, turn]: number[]) => ({ x, z, turn })),
      sites: Object.fromEntries((Object.keys(sites) as Site[]).map((s) => [s, { x: raw.sites[s].x, z: raw.sites[s].z, turn: raw.sites[s].turn }])) as Plan['sites'],
      spots: new Map((raw.spots ?? []).filter(([ref]) => /^c-[\w-]+$/.test(ref)).map(([ref, { x, z, turn }]: [string, Spot]) => [ref, { x, z, turn }])),
      auto: raw.auto === true,
      own: raw.own === true,
      away: new Set((raw.away as unknown[] ?? []).filter((ref): ref is string => typeof ref === 'string' && (ref in sites || /^c-[\w-]+$/.test(ref) || (/^h\d+$/.test(ref) && Number(ref.slice(1)) < room)))),
      fed: new Set((raw.fed as unknown[]).filter((ref): ref is string => typeof ref === 'string'))
    }
    const all = [...plan.homes, ...Object.values(plan.sites), ...plan.spots.values()]
    if (raw.kind !== 'open-world-map' || raw.version !== 2 || plan.homes.length !== room || !all.every(good)) return null
    for (const ref of plan.away) plan.spots.delete(ref)
    const refs = [...plan.homes.map((_, i) => `h${i}`), ...Object.keys(sites), ...plan.spots.keys()].filter((ref) => !plan.away.has(ref))
    const busy = taken(plan)
    if (!refs.every((ref) => fits(plan, ref, spotOf(plan, ref).x, spotOf(plan, ref).z, busy).every((c) => c.ok))) return null
    if (old) addLibrary(plan)
    if (plan.auto) {
      const { decor } = townPlan()
      plan.auto = [...plan.decor].every(([k, name]) => name === 'lamp' || name === 'flower' || decor.get(k) === name)
    }
    return plan
  } catch {
    return null
  }
}

/** The text of a map file, for Layout mode. */
export const write = (plan: Plan) => JSON.stringify(pack(plan))
export const read = (text: string) => {
  try {
    return unpack(JSON.parse(text) as MapSnapshot)
  } catch {
    return null
  }
}

export const now = { plan: townPlan() }
