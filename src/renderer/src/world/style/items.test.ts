import { expect, test } from 'vitest'
import { agentDesigns } from '../../../../items/agent-design'
import { channelStyles } from '../../../../items/channel-style'
import { decorations } from '../../../../items/decorations'
import { mainCharacters } from '../../../../items/main-character'
import { streetStyles } from '../../../../items/street-style'
import type { Pen } from './paint'
import { type V3, Sculpt, random } from './shapes'
import type { Tinted } from './types'

const measure = (draw: Tinted, color = '#f0503f') => {
  const sculpt = new Sculpt()
  draw(sculpt, color)
  const parts = sculpt.parts()
  const spots = parts.flatMap(({ geo }) => {
    const pos = geo.getAttribute('position')
    return Array.from({ length: pos.count }, (_, i): V3 => [pos.getX(i), pos.getY(i), pos.getZ(i)])
  })
  const most = (of: (spot: V3) => number) => spots.reduce((top, spot) => Math.max(top, of(spot)), -Infinity)
  return { spots, kinds: parts.map(({ kind, geo }) => `${kind} ${geo.getAttribute('position').count}`), top: most(([, y]) => y), low: -most(([, y]) => -y), out: most(([x, , z]) => Math.hypot(x, z)) }
}
const between = (value: number, least: number, max: number, what: string) => {
  expect(value, `${what} is ${value.toFixed(2)}, at least ${least}`).toBeGreaterThanOrEqual(least)
  expect(value, `${what} is ${value.toFixed(2)}, at most ${max}`).toBeLessThanOrEqual(max)
}

const things = Object.entries(decorations)
const styles = Object.entries(channelStyles)
const designs = Object.entries(agentDesigns)
const colors = ['#000000', '#ffffff']

test.each([...things, ...styles])('%s is a sound model', (name, { draw }) => {
  const { spots, kinds, low } = measure(draw)
  expect(spots.every((spot) => spot.every(Number.isFinite)), `${name}: every number is a real one`).toBe(true)
  between(spots.length / 3, 12, 30000, `${name}: the number of triangles`)
  between(low, -0.1, 0.05, `${name}: the lowest point`)
  for (const color of colors) {
    const other = measure(draw, color)
    expect(other.kinds, `${name}: the same shapes in every color`).toEqual(kinds)
    expect(other.spots, `${name}: the same places in every color, without chance`).toEqual(spots)
  }
})

test.each(things)('%s has the size of a garden thing', (name, item) => {
  const { top, out } = measure(item.draw)
  between(top, 0.4, 3, `${name}: the height`)
  between(out, 0.2, 1.3, `${name}: the distance from the middle to the edge`)
  between(item.fade, 0, 3, `${name}: fade`)
  between(item.solid, 0, 1, `${name}: solid`)
  between(item.size, 0.5, 1.3, `${name}: size`)
  between(item.reach, Math.max(top, out) * 0.6, 3.5, `${name}: reach`)
})

test.each(styles)('%s leaves room for the agents of a channel', (name, { draw, solid, posts }) => {
  const { spots, top, out } = measure(draw)
  between(top, 0.4, 3.2, `${name}: the height`)
  between(out, 0.5, 4, `${name}: the distance from the middle to the edge`)
  between(solid, 0, 1.6, `${name}: solid`)
  const inWay = (spot: V3) => {
    const [x, y, z] = spot
    const far = Math.hypot(x, z)
    return y > 0.15 && y < 1.8 && ((far > 1.7 && far < 3.1) || (Math.abs(x) < 0.8 && z > 1.7))
  }
  expect(spots.filter(inWay).length, `${name}: the ring where agents stand and the way in are free`).toBe(0)
  for (const [x, z] of posts) between(Math.hypot(x, z), 3.1, 3.9, `${name}: the distance of a post from the middle`)
})

test.each(designs)('%s is a sound agent with a house', (name, { head, body, tool, house, wide, tall, roof }) => {
  between(wide, 0.8, 1.3, `${name}: wide`)
  between(tall, 2, 3, `${name}: tall`)
  between(roof, 3, 5.6, `${name}: roof`)
  for (const [part, draw] of Object.entries({ head, body, tool, house })) {
    const { spots, kinds, out } = measure(draw)
    expect(spots.every((spot) => spot.every(Number.isFinite)), `${name}, ${part}: every number is a real one`).toBe(true)
    between(spots.length / 3, 12, part === 'house' ? 60000 : 20000, `${name}, ${part}: the number of triangles`)
    between(out, 0.05, part === 'house' ? 2.6 : 1.1, `${name}, ${part}: the distance from the middle to the edge`)
    for (const color of colors) {
      const other = measure(draw, color)
      expect(other.kinds, `${name}, ${part}: the same shapes in every color`).toEqual(kinds)
      expect(other.spots, `${name}, ${part}: the same places in every color, without chance`).toEqual(spots)
    }
  }
})

test.each(Object.entries(mainCharacters))('%s is a sound main character', (name, { head, body, tool, left, wide, tall, color, skin, hair, legs, boot }) => {
  between(wide, 0.8, 1.3, `${name}: wide`)
  between(tall, 2, 3, `${name}: tall`)
  for (const tone of [color, skin, hair, legs, boot]) expect(tone, `${name}: a color`).toMatch(/^#[0-9a-f]{6}$/)
  for (const [part, draw] of Object.entries({ head, body, tool, ...(left && { left }) })) {
    const { spots, kinds, out } = measure(draw)
    expect(spots.every((spot) => spot.every(Number.isFinite)), `${name}, ${part}: every number is a real one`).toBe(true)
    between(spots.length / 3, 12, 30000, `${name}, ${part}: the number of triangles`)
    between(out, 0.05, 1.2, `${name}, ${part}: the distance from the middle to the edge`)
    expect(measure(draw, '#000000').kinds, `${name}, ${part}: the same shapes in every color`).toEqual(kinds)
    expect(measure(draw).spots, `${name}, ${part}: the same places every time`).toEqual(spots)
  }
})

test.each(designs)('the house of %s fits its place', (name, { house, roof }) => {
  const { top, low } = measure(house)
  between(low, -0.1, 0.05, `${name}: the lowest point of the house`)
  between(roof, top - 0.3, top + 0.8, `${name}: roof, for a house ${top.toFixed(2)} high`)
})

const painted = (draw: (g: Pen, dice: () => number) => void) => {
  const steps: string[] = []
  const numbers: number[] = []
  const note = (name: string, values: unknown[]) => {
    steps.push(`${name} ${values.join(' ')}`)
    numbers.push(...values.filter((value) => typeof value === 'number'))
  }
  const pen = new Proxy({}, {
    get: (_, name) => (...values: unknown[]) => note(String(name), values),
    set: (_, name, value) => {
      note(String(name), [value])
      return true
    }
  }) as Pen
  draw(pen, random(21))
  return { steps, numbers }
}

test.each(Object.entries(streetStyles))('%s is a sound street', (name, { base, tile = 4, draw }) => {
  const { steps, numbers } = painted(draw)
  expect(base, `${name}: base is a color`).toMatch(/^#[0-9a-f]{6}$/)
  expect([2, 4, 8], `${name}: tile`).toContain(tile)
  between(steps.length, 10, 60000, `${name}: the number of steps to draw it`)
  expect(numbers.every(Number.isFinite), `${name}: every number is a real one`).toBe(true)
  expect(steps.filter((step) => step.startsWith('save')).length, `${name}: each save has a restore`).toBe(steps.filter((step) => step.startsWith('restore')).length)
  expect(painted(draw).steps, `${name}: the same every time`).toEqual(steps)
})

const models = import.meta.glob<string>('../../../../items/*.ts', { query: '?raw', import: 'default', eager: true })
const core = import.meta.glob<string>('./village/*.ts', { query: '?raw', import: 'default', eager: true })
test('every cut shape of an item has a name of its own', () => {
  const [mine, taken] = [models, core].map((files) => Object.values(files).flatMap((text) => [...text.matchAll(/\bcut\('([^']+)'/g)].map(([, name]) => name)))
  expect(mine.length).toBeGreaterThan(5)
  expect(mine.filter((name, i) => mine.indexOf(name) !== i || taken.includes(name))).toEqual([])
})
