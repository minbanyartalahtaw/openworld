import type { Decor, FreeStreet, Spot, Street } from '../../../shared/town'
import { leftOf } from '../state/purse'
import { residents } from '../state/town'
import { type Plan, around, cell, cellAt, cellsOf, cols, doorway, fits, inside, key, middle, place, reach, room, rows, sizeOf, spotOf, starters, taken, townPlan } from './plan'
import { type V2, random } from './style/shapes'

export interface Layout { name: string; about: string; make: () => Plan }
type Home = [i: number, j: number, turn: number]
type Mix = [Decor, number][]
interface Look { seed: number; trees: number; apart: number; mix: Mix }

const small: Mix = [['flower', 0.45], ['bush', 0.35], ['rock', 0.2]]
const calm: Mix = [['oak', 0.3], ['lime', 0.26], ['pine', 0.12], ['bush', 0.12], ['flower', 0.16], ['rock', 0.04]]
const woods: Mix = [['pine', 0.46], ['oak', 0.2], ['lime', 0.1], ['bush', 0.1], ['rock', 0.07], ['stump', 0.07]]

const spotAt = (i: number, j: number, turn: number, size: number): Spot => ({ x: (i + size / 2 - cols / 2) * cell, z: (j + size / 2 - rows / 2) * cell, turn })
const steps = (from: number, count: number, step = 4) => Array.from({ length: count }, (_, n) => from + n * step)
const range = (from: number, to: number) => steps(from, to - from + 1, 1)

const blank = (mine: V2, library: V2): Plan => ({
  roads: new Map(), decor: new Map(), homes: [], spots: new Map(), auto: false, own: true, fed: new Set(), away: new Set(),
  sites: { mine: spotAt(...mine, 0, 4), library: spotAt(...library, 0, 4) }
})
const lay = (plan: Plan, i0: number, j0: number, i1: number, j1: number, street: FreeStreet) => {
  for (const j of range(j0, j1)) for (const i of range(i0, i1)) plan.roads.set(key(i, j), street)
}
const loop = (plan: Plan, i0: number, j0: number, i1: number, j1: number, street: FreeStreet) => {
  lay(plan, i0, j0, i1, j0 + 1, street)
  lay(plan, i0, j1 - 1, i1, j1, street)
  lay(plan, i0, j0, i0 + 1, j1, street)
  lay(plan, i1 - 1, j0, i1, j1, street)
}
/** The same houses in all four corners of the map. */
const corners = (homes: Home[]) => homes.flatMap(([i, j, turn]): Home[] => {
  const [across, down] = [cols - 2 - i, rows - 2 - j]
  const [side, flip] = [turn % 2 ? 4 - turn : turn, turn % 2 ? turn : 2 - turn]
  return [[i, j, turn], [across, j, side], [i, down, flip], [across, down, turn % 2 ? side : flip]]
})
const pickOf = (mix: Mix, dice: number) => {
  let sum = 0
  return (mix.find(([, share]) => (sum += share) > dice) ?? mix[0])[0]
}

const finish = (plan: Plan, homes: Home[], { seed, trees, apart, mix }: Look) => {
  const { x: mx, z: mz } = plan.sites.mine
  const far = ({ x, z }: Spot) => Math.hypot(x - mx, z - mz)
  plan.homes = homes.map(([i, j, turn]) => spotAt(i, j, turn, 2)).sort((a, b) => far(a) - far(b)).slice(0, room)
  const busy = taken(plan)
  const put = (name: Decor, [i, j]: V2) => {
    const k = key(i, j)
    if (inside(i, j) && !busy.has(k) && !plan.roads.has(k) && !plan.decor.has(k)) plan.decor.set(k, name)
  }
  for (const site of Object.values(plan.sites)) for (const [name, x, z] of [['lamp', -5, 5], ['lamp', 5, 5], ['flower', -3, 5], ['flower', 3, 5]] as [Decor, number, number][]) put(name, cellAt(...place(site, [x, z])))
  for (const home of plan.homes) for (const [name, x, z] of [['lamp', 3, 3], ['flower', -3, 1]] as [Decor, number, number][]) put(name, cellAt(...place(home, [x, z])))
  const dice = random(seed)
  const made: V2[] = []
  for (let n = 0; n < 9000 && made.length < trees; n++) {
    const at: V2 = [1 + Math.floor(dice() * (cols - 2)), 1 + Math.floor(dice() * (rows - 2))]
    if (made.some(([i, j]) => Math.hypot(i - at[0], j - at[1]) < apart)) continue
    const near = range(-1, 1).some((a) => range(-1, 1).some((b) => busy.has(key(at[0] + a, at[1] + b)) || plan.roads.has(key(at[0] + a, at[1] + b))))
    if (busy.has(key(...at)) || plan.roads.has(key(...at))) continue
    made.push(at)
    put(pickOf(near ? small : mix, dice()), at)
  }
  return plan
}

const roundTown = () => {
  const plan = blank([33, 26], [43, 26])
  const wide = 1.25
  const [ci, cj] = [cols / 2, rows / 2]
  for (const k of range(0, cols * rows - 1)) {
    const [i, j] = [k % cols, Math.floor(k / cols)]
    const d = Math.hypot((i + 0.5 - ci) / wide, j + 0.5 - cj)
    for (const [r, street] of [[9.2, 'slab'], [18.6, 'cobble'], [28, 'cobble']] as [number, FreeStreet][]) if (d >= r && d < r + 1.9) plan.roads.set(k, street)
  }
  lay(plan, 2, 31, 77, 32, 'cobble')
  lay(plan, 39, 2, 40, 61, 'cobble')
  lay(plan, 29, 31, 50, 32, 'slab')
  lay(plan, 39, 23, 40, 40, 'slab')
  const homes: Home[] = []
  const angle = ([i, j]: V2) => Math.atan2((ci - i - 1) / wide, cj - j - 1)
  const far = ([i, j]: V2) => Math.hypot((ci - i - 1) / wide, cj - j - 1)
  const list = range(1, 37).flatMap((i) => range(1, 29).map((j): V2 => [i, j])).sort((a, b) => angle(a) - angle(b))
  for (const outward of [false, true]) for (const [i, j] of list) {
    if (far([i, j]) < 11) continue
    const flat = Math.abs(ci - i - 1) / wide > Math.abs(cj - j - 1)
    const turn = flat ? (outward ? 3 : 1) : outward ? 2 : 0
    const spot = spotAt(i, j, turn, 2)
    const ahead = (n: number) => [-1, 1].map((x) => plan.roads.has(key(...cellAt(...place(spot, [x, 3 + n * 2])))))
    if (ahead(0).some(Boolean) || !ahead(1).every(Boolean)) continue
    if (!cellsOf(spot.x, spot.z, 2).every(([a, b]) => !plan.roads.has(key(a, b)))) continue
    if (homes.some(([a, b]) => Math.max(Math.abs(a - i), Math.abs(b - j)) < 4)) continue
    homes.push([i, j, turn])
  }
  return finish(plan, corners(homes.sort(([a, b], [c, d]) => far([a, b]) - far([c, d])).slice(0, room / 4)), { seed: 12, trees: 330, apart: 1.9, mix: calm })
}

const fourVillages = () => {
  const plan = blank([34, 26], [42, 26])
  for (const i of [5, 47]) for (const j of [5, 43]) loop(plan, i, j, i + 27, j + 15, 'brick')
  lay(plan, 5, 31, 74, 32, 'cobble')
  for (const i of [18, 60]) {
    lay(plan, i, 21, i + 1, 30, 'cobble')
    lay(plan, i, 33, i + 1, 42, 'cobble')
  }
  const homes: Home[] = [
    ...steps(6, 7).map((i): Home => [i, 2, 0]),
    ...[6, 10, 14, 22, 26, 30].map((i): Home => [i, 22, 2]),
    ...steps(6, 4).flatMap((j): Home[] => [[2, j, 1], [34, j, 3]]),
    ...[10, 14, 22, 26].map((i): Home => [i, 28, 0])
  ]
  return finish(plan, corners(homes), { seed: 5, trees: 330, apart: 1.9, mix: calm })
}

const bigPark = () => {
  const plan = blank([33, 26], [43, 26])
  loop(plan, 2, 2, 77, 61, 'sand')
  loop(plan, 12, 12, 67, 51, 'sand')
  lay(plan, 2, 31, 77, 32, 'sand')
  lay(plan, 39, 2, 40, 61, 'sand')
  lay(plan, 14, 31, 65, 32, 'slab')
  lay(plan, 39, 14, 40, 49, 'slab')
  const homes: Home[] = [
    ...steps(5, 8).map((i): Home => [i, 5, 2]), ...steps(10, 5).map((j): Home => [5, j, 3]),
    ...steps(12, 7).map((i): Home => [i, 9, 0]), ...steps(13, 5).map((j): Home => [9, j, 1])
  ]
  return finish(plan, corners(homes), { seed: 31, trees: 420, apart: 1.7, mix: calm })
}

const mainStreet = () => {
  const plan = blank([28, 25], [48, 25])
  for (const i of [9, 24, 39, 54, 69]) lay(plan, i, 2, i + 1, 61, 'cobble')
  lay(plan, 2, 30, 77, 33, 'slab')
  const homes = steps(3, 5).flatMap((j) => ([[6, 1], [12, 3], [21, 1], [27, 3], [36, 1]] as V2[]).map(([i, turn]): Home => [i, j, turn]))
  return finish(plan, corners(homes), { seed: 8, trees: 300, apart: 1.9, mix: calm })
}

const forest = () => {
  const lanes = steps(8, 4, 15)
  const wave = (i: number) => 3 * Math.sin(i / 8.5) + 1.2 * Math.sin(i / 3.7 + 1)
  const top = (lane: number, i: number) => Math.round(lane + wave(i))
  const over = (lane: number, i: number, size: number) => Math.min(...range(i, i + size - 1).map((n) => top(lane, n))) - 1 - size
  const under = (lane: number, i: number, size: number) => Math.max(...range(i, i + size - 1).map((n) => top(lane, n))) + 3
  const plan = blank([34, over(lanes[1], 34, 4)], [43, over(lanes[1], 43, 4)])
  for (const lane of lanes) for (const i of range(3, 76)) lay(plan, i, top(lane, i), i, top(lane, i) + 1, 'dirt')
  for (const [n, sides] of [[5, 73], [21, 57], [5, 73]].entries()) for (const side of sides) {
    const [from, to] = [top(lanes[n], side), top(lanes[n + 1], side)]
    for (const j of range(from, to)) {
      const i = side + Math.round(1.6 * Math.sin(((j - from) / (to - from)) * Math.PI))
      lay(plan, i, j, i + 1, j, 'dirt')
    }
  }
  const homes: Home[] = []
  const busy = taken(plan)
  for (const lane of lanes) for (const [first, turn] of [[2, 0], [4, 2]]) for (const [n, i] of steps(first, 19).entries()) {
    if (n % 5 === (turn ? 1 : 3)) continue
    const j = turn ? under(lane, i, 2) : over(lane, i, 2)
    const spot = spotAt(i, j, turn, 2)
    if (fits(plan, 'h0', spot.x, spot.z, busy).every((c) => c.ok) && cellsOf(spot.x, spot.z, 4).every(([a, b]) => !busy.has(key(a, b))) && [-0.45, 0].every((lane) => doorway(plan, 'h0', spot, lane, 1, 2, busy))) homes.push([i, j, turn])
  }
  return finish(plan, homes, { seed: 3, trees: 700, apart: 1.5, mix: woods })
}

export const layouts = {
  starter: { name: 'Starter town', about: 'Streets grow when agents move in.', make: townPlan },
  round: { name: 'Round town', about: 'Rings of houses around the middle.', make: roundTown },
  villages: { name: 'Four villages', about: 'Four small villages, each with a green.', make: fourVillages },
  park: { name: 'Big park', about: 'All houses stand around one park.', make: bigPark },
  main: { name: 'Main street', about: 'One wide street with side streets.', make: mainStreet },
  forest: { name: 'Forest', about: 'Winding paths between many trees.', make: forest }
} satisfies Record<string, Layout>
export type LayoutName = keyof typeof layouts

const beside = (k: number) => [k + 1, k - 1, k + cols, k - cols]
const streetTo = (plan: Plan, ways: ReadonlyMap<number, Street>, ref: string) => {
  const ahead = (n: number) => [-1, 1].map((x) => key(...cellAt(...place(spotOf(plan, ref), [x, sizeOf(ref) + 1 + n * 2])))).filter((k) => ways.has(k))
  const starts = range(0, reach - 1).map(ahead).find((list) => list.length) ?? []
  const back = new Map<number, number | null>(starts.map((k) => [k, null]))
  let end: number | null = null
  for (const k of back.keys()) {
    if (plan.roads.has(k)) {
      end = k
      break
    }
    for (const next of beside(k)) if (ways.has(next) && !back.has(next)) back.set(next, k)
  }
  const trail = new Set(starts)
  for (let k = end; k !== null; k = back.get(k) ?? null) trail.add(k)
  const wide = [...trail].flatMap((k) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => k + a + b * cols)))
  return new Map([...wide].flatMap((k): [number, Street][] => (ways.has(k) && !plan.roads.has(k) ? [[k, ways.get(k)!]] : [])))
}

/** A layout as it comes to the map: streets and decorations for the houses in use, at least the first ten, and never more than the user has. */
export const layoutFor = (name: LayoutName): Plan => {
  const plan = layouts[name].make()
  if (!plan.own) return plan
  const refs = new Set(['mine', 'library', ...residents.map(({ slot }) => `h${slot}`)])
  for (let i = 0; refs.size < starters + 2; i++) refs.add(`h${i}`)
  const ways = plan.roads
  plan.roads = new Map()
  for (const ref of refs) {
    const fresh = streetTo(plan, ways, ref)
    const enough = [...new Set(fresh.values())].every((street) => leftOf(street, plan.roads) >= [...fresh.values()].filter((one) => one === street).length)
    if (enough) for (const [k, street] of fresh) plan.roads.set(k, street)
  }
  around(plan, [...refs])
  const { x, z } = plan.sites.mine
  const far = (k: number) => Math.hypot(middle(k)[0] - x, middle(k)[1] - z)
  const all = [...plan.decor].sort(([a], [b]) => far(a) - far(b))
  plan.decor = new Map()
  for (const [k, item] of all) if (leftOf(item, plan.decor)) plan.decor.set(k, item)
  return plan
}
