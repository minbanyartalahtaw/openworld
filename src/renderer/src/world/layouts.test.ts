import { beforeEach, expect, test } from 'vitest'
import { decorLimits } from '../../../shared/shop'
import { type FreeSupply, freeSupplies, stockOf, streetPack, supplies, tally } from '../../../shared/supplies'
import { freeDecor, freeStreets, limits, newProfile } from '../../../shared/town'
import { purse } from '../state/purse'
import { restore } from '../state/town'
import './homes'
import { type LayoutName, layoutFor, layouts } from './layouts'
import { type Plan, cols, doorway, firstHomes, grow, openSpot, pack, read, room, settleAt, sizeOf, spotOf, taken, unpack, write } from './plan'

const names = Object.keys(layouts) as LayoutName[]
const ready = names.filter((name) => name !== 'starter')
const empty = { burn: 0, owned: [], pieces: {}, more: {} }
const groups = 2
const use = (plan: Plan) => tally([...plan.decor.values(), ...plan.roads.values()])
const cutOff = (plan: Plan, refs: string[]) => {
  const busy = taken(plan)
  return refs.filter((ref) => (ref.startsWith('h') ? [-0.45, 0] : [0]).some((lane) => !doorway(plan, ref, spotOf(plan, ref), lane, 1, sizeOf(ref), busy)))
}
const people = (...slots: number[]) => restore({ agents: slots.map((slot) => ({ id: `a_${slot}`, name: `${slot}`, slot, profile: newProfile() })), channels: [], me: {}, town: null } as unknown as Parameters<typeof restore>[0])
/** A layout with ten houses and two groups in it. */
const settled = (name: LayoutName) => {
  const plan = layoutFor(name)
  const refs = [...firstHomes]
  if (!plan.own) for (const ref of refs.slice(1)) expect(grow(plan, ref), ref).toBe(true)
  for (let n = 0; n < groups; n++) {
    const ref = `c-${n}`
    settleAt(plan, ref, openSpot(plan, ref)!)
    if (!plan.own) expect(grow(plan, ref), ref).toBe(true)
    refs.push(ref)
  }
  return { plan, refs }
}
beforeEach(() => {
  Object.assign(purse, empty)
  people()
})

test.each(names)('%s has a place for 100 houses and opens again from a file', (name) => {
  const plan = layouts[name].make()
  expect(plan.homes).toHaveLength(room)
  expect(new Set(plan.homes.map(({ x, z }) => `${x} ${z}`)).size).toBe(room)
  expect(plan.away.size).toBe(0)
  expect(read(write(plan))).toEqual(plan)
  expect(layouts[name].make()).toEqual(plan)
})

test.each(ready)('%s has a street at every door, with all channels in town', (name) => {
  const plan = layouts[name].make()
  for (let n = 0; n < limits.channels; n++) {
    const spot = openSpot(plan, `c-${n}`)
    expect(spot).not.toBeNull()
    settleAt(plan, `c-${n}`, spot!)
  }
  const busy = taken(plan)
  const lost = [...new Set(busy.values())].filter((ref) => (ref.startsWith('h') ? [-0.45, 0] : [0]).some((lane) => !doorway(plan, ref, spotOf(plan, ref), lane, 1, sizeOf(ref), busy)))
  expect(lost).toEqual([])
})

test.each(names)('%s has a street for ten houses and two groups, and needs nothing from the Shop', (name) => {
  const { plan, refs } = settled(name)
  expect(cutOff(plan, refs)).toEqual([])
  for (const [item, used] of use(plan)) expect(used, item).toBeLessThanOrEqual(stockOf(empty, item))
})

test('the start is what ten houses need, rounded up to the next ten', () => {
  const plans = names.map((name) => use(settled(name).plan))
  for (const item of freeSupplies) {
    const most = Math.max(...plans.map((used) => used.get(item) ?? 0))
    if (most) expect(supplies[item].base, item).toBe(Math.ceil(most / 10) * 10)
  }
})

test.each(ready)('%s has one connected street also for ten houses', (name) => {
  const { roads } = layoutFor(name)
  const seen = new Set([[...roads.keys()][0]])
  for (const k of seen) for (const next of [k + 1, k - 1, k + cols, k - cols]) if (roads.has(next)) seen.add(next)
  expect(seen.size).toBe(roads.size)
})

test.each(names)('%s never takes more than there is, and more streets bring more houses to it', (name) => {
  people(...Array.from({ length: 30 }, (_, i) => i))
  const homes = Array.from({ length: 30 }, (_, i) => `h${i}`)
  const make = () => {
    const plan = layoutFor(name)
    if (!plan.own) for (const ref of ['library', ...homes]) grow(plan, ref)
    for (const [item, used] of use(plan)) expect(used, item).toBeLessThanOrEqual(stockOf(purse, item))
    return cutOff(plan, homes).length
  }
  expect(make()).toBeGreaterThan(0)
  purse.more = Object.fromEntries(freeSupplies.map((item: FreeSupply) => [item, streetPack * 4]))
  expect(make()).toBe(0)
})

test('a town from before the smaller start keeps its trees', () => {
  const plan = layouts.starter.make()
  const empty = Array.from({ length: cols }, (_, k) => k).find((k) => !plan.decor.has(k))!
  const old = { ...plan, decor: new Map([...plan.decor, [empty, 'oak' as const]]) }
  expect(unpack(pack(plan))?.auto).toBe(true)
  expect(unpack(pack(old))).toMatchObject({ auto: false, own: false, decor: old.decor })
})

test.each(ready)('%s has one connected street and nothing from the Shop', (name) => {
  const { roads, decor } = layouts[name].make()
  const seen = new Set([[...roads.keys()][0]])
  for (const k of seen) for (const next of [k + 1, k - 1, k + cols, k - cols]) if (roads.has(next)) seen.add(next)
  expect(seen.size).toBe(roads.size)
  expect([...roads.values()].filter((street) => !freeStreets.some((one) => one === street))).toEqual([])
  expect(decor.size).toBeLessThan(decorLimits.free)
  expect([...decor.values()].filter((item) => !freeDecor.some((one) => one === item))).toEqual([])
})
