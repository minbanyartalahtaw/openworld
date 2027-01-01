import { expect, test } from 'vitest'
import { decorLimits } from '../../../shared/shop'
import { freeDecor, freeStreets, limits } from '../../../shared/town'
import { type LayoutName, layouts } from './layouts'
import { cols, doorway, openSpot, read, room, settleAt, sizeOf, spotOf, taken, write } from './plan'

const names = Object.keys(layouts) as LayoutName[]
const ready = names.filter((name) => name !== 'starter')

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

test.each(ready)('%s has one connected street and nothing from the Shop', (name) => {
  const { roads, decor } = layouts[name].make()
  const seen = new Set([[...roads.keys()][0]])
  for (const k of seen) for (const next of [k + 1, k - 1, k + cols, k - cols]) if (roads.has(next)) seen.add(next)
  expect(seen.size).toBe(roads.size)
  expect([...roads.values()].filter((street) => !freeStreets.some((one) => one === street))).toEqual([])
  expect(decor.size).toBeLessThan(decorLimits.free)
  expect([...decor.values()].filter((item) => !freeDecor.some((one) => one === item))).toEqual([])
})
