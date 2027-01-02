import { beforeEach, expect, test, vi } from 'vitest'
import type { Agent, Street } from '../../../shared/town'
import { newProfile } from '../../../shared/town'
import { supplies } from '../../../shared/supplies'
import { leftOf, purse } from '../state/purse'
import { restore } from '../state/town'
import { Design } from './design'
import { type Plan, buildAt, cellAt, cellsOf, cols, doorway, fits, grow, key, landing, now, read, rows, spotOf, taken, townPlan, write } from './plan'
import type { V2 } from './style/shapes'
import { whose } from './village'

/** The pictures need a screen. What is tested here does not. */
vi.mock('./time', () => ({}))
vi.mock('./style/paint', () => ({}))
vi.mock('./style', () => ({ style: { palette: {}, stuff: {}, house: () => {}, roofOf: () => 3 } }))

const spot = { x: 20, z: 20, turn: 0 }
const under = (x = spot.x, z = spot.z, size = 2) => cellsOf(x, z, size).map((c) => key(...c))
const state = (plan: Plan) => write({ ...plan, roads: new Map([...plan.roads].sort(([a], [b]) => a - b)), decor: new Map([...plan.decor].sort(([a], [b]) => a - b)) })
const milo = { id: 'a_milo', name: 'Milo', kind: 'frontend', color: '#3a86ff', trait: '', slot: 0, profile: newProfile() } as unknown as Agent

let design: Design
/** An empty field with these agents in town. */
const begin = (agents: Agent[]) => {
  restore({ agents, channels: [], me: {}, town: null } as unknown as Parameters<typeof restore>[0])
  const plan = townPlan()
  Object.assign(plan, { roads: new Map(), decor: new Map(), auto: false, own: true })
  plan.homes.forEach((home, i) => Object.assign(home, { x: -70 + (i % 34) * 4, z: -56 + Math.floor(i / 34) * 4 }))
  now.plan = plan
  design = new Design()
  design.start()
}
beforeEach(() => {
  Object.assign(purse, { burn: 0, owned: [], pieces: {}, more: {} })
  begin([])
})
const move = (ref: string, [x, z]: V2) => {
  const from = spotOf(now.plan, ref)
  design.press([from.x, from.z], ref)
  design.drag([x, z])
  const label = design.labels[0]
  design.release()
  return label
}

test('a house goes on a street and a decoration, and one Undo brings them back', () => {
  const [a, b, c, d] = under()
  now.plan.roads.set(a, 'cobble').set(b, 'sand')
  now.plan.decor.set(c, 'beside-campfire').set(d, 'oak')
  const [next] = under(spot.x + 4)
  now.plan.roads.set(next, 'brick')
  const before = state(now.plan)
  expect(move('h0', [spot.x, spot.z])).toMatchObject({ ref: 'h0', x: spot.x, z: spot.z, ok: true, note: 'Removes: street, 2 decorations' })
  expect(spotOf(now.plan, 'h0')).toMatchObject({ x: spot.x, z: spot.z })
  expect([...now.plan.roads.keys()]).toEqual([next])
  expect(now.plan.decor.size).toBe(0)
  expect(read(write(now.plan))).not.toBeNull()
  design.undo()
  expect(state(now.plan)).toBe(before)
  expect(design.canUndo).toBe(false)
  design.redo()
  expect([...now.plan.roads.keys()]).toEqual([next])
})

test('a house from the tray goes on a street too', () => {
  begin([milo])
  now.plan.away.add('h0')
  design.sync()
  for (const k of under()) now.plan.roads.set(k, 'cobble')
  design.hold('h0')
  design.hover([spot.x, spot.z], null)
  expect(design.labels).toMatchObject([{ ref: 'h0', ok: true, note: 'Removes: street' }])
  design.press([spot.x, spot.z], null)
  design.release()
  expect(now.plan.roads.size).toBe(0)
  expect(now.plan.away.has('h0')).toBe(false)
  design.undo()
  expect(now.plan.roads.size).toBe(4)
  expect(now.plan.away.has('h0')).toBe(true)
})

test('another building and the edge still stop a house, and nothing is removed', () => {
  const { x, z } = spotOf(now.plan, 'h40')
  const before = state(now.plan)
  expect(move('h0', [x, z])).toMatchObject({ ok: false, note: 'No room here' })
  expect(move('h0', [200, 200])).toMatchObject({ ok: false })
  expect(state(now.plan)).toBe(before)
  expect(design.canUndo).toBe(false)
})

test('the app itself still keeps off the streets, and a door without a street has no path', () => {
  now.plan.roads.set(under()[0], 'cobble')
  expect(landing(now.plan, 'h0', spot.x, spot.z).every(({ ok }) => ok)).toBe(true)
  expect(fits(now.plan, 'h0', spot.x, spot.z).every(({ ok }) => ok)).toBe(false)
  const [front] = under(spot.x, spot.z + 4)
  now.plan.roads.set(front, 'cobble').set(front + 1, 'cobble')
  const path = () => doorway(now.plan, 'h0', spot, 0, 1, 2, taken(now.plan))
  buildAt(now.plan, 'h0', spot)
  expect(path()).not.toBeNull()
  buildAt(now.plan, 'h1', { ...spot, z: spot.z + 4 })
  expect(path()).toBeNull()
})

test('a bought decoration under a house can be placed again', () => {
  purse.pieces = { campfire: 1 }
  now.plan.decor.set(under()[0], 'beside-campfire')
  expect(leftOf('beside-campfire', now.plan.decor)).toBe(0)
  expect(move('h0', [spot.x, spot.z]).note).toBe('Removes: Campfire')
  expect(leftOf('beside-campfire', now.plan.decor)).toBe(1)
  design.undo()
  expect(leftOf('beside-campfire', now.plan.decor)).toBe(0)
})

const use = (street: Street, n: number) => { for (let k = 0; k < n; k++) now.plan.roads.set(k, street) }

test('a street stops where the squares end, starting from where it was drawn', () => {
  use('plank', supplies.plank.base - 3)
  design.use('street')
  design.street = 'plank'
  design.brush = 'thin'
  design.press([0, 30], null)
  design.drag([20, 30])
  const notes: string[] = []
  design.onState = () => { notes.push(design.note) }
  design.release()
  expect(leftOf('plank', now.plan.roads)).toBe(0)
  const fresh = [...now.plan.roads.keys()].slice(supplies.plank.base - 3)
  const start = key(...cellAt(0, 30))
  expect(fresh).toContain(start)
  expect(notes.join(' ')).toContain('No more of this: Wood planks. Buy more in the Shop')
})

test('one look for all streets needs enough squares', () => {
  use('sand', supplies.plank.base + 10)
  design.street = 'plank'
  const before = state(now.plan)
  design.repave()
  expect(state(now.plan)).toBe(before)
  purse.more = { plank: 10 }
  design.repave()
  expect(new Set(now.plan.roads.values())).toEqual(new Set(['plank']))
})

test('the town never lays more street, lamps or flowers than there are', () => {
  const plan = townPlan()
  const sand = supplies.sand.base - [...plan.roads.values()].filter((one) => one === 'sand').length
  const free = Array.from({ length: cols * rows }, (_, k) => k).filter((k) => !plan.roads.has(k) && !taken(plan).has(k))
  for (const k of free.slice(-sand)) plan.roads.set(k, 'sand')
  for (const k of free.slice(0, supplies.lamp.base)) plan.decor.set(k, 'lamp')
  const lamps = [...plan.decor.values()].filter((one) => one === 'lamp').length
  for (let n = 0; n < 100; n++) grow(plan, `h${n}`)
  const count = (name: string, cells: Map<number, string>) => [...cells.values()].filter((one) => one === name).length
  expect(count('sand', plan.roads)).toBeLessThanOrEqual(supplies.sand.base)
  expect(count('cobble', plan.roads)).toBeLessThanOrEqual(supplies.cobble.base)
  expect(count('lamp', plan.decor)).toBeLessThanOrEqual(Math.max(lamps, supplies.lamp.base))
})

test('the mouse and a click show whose place it is', () => {
  begin([milo])
  expect(['h0', 'h1', 'mine', 'library'].map(whose)).toEqual(["Milo's house", 'Empty place', 'My house', 'Library'])
  design.hover([0, 0], 'h0')
  expect(design.labels.map(({ ref }) => ref)).toEqual(['h0'])
  const { x, z } = spotOf(now.plan, 'h1')
  design.press([x, z], 'h1')
  design.release()
  design.hover([0, 0], null)
  expect(design.labels.map(({ ref }) => ref)).toEqual(['h1'])
})
