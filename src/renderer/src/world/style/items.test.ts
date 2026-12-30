import { expect, test } from 'vitest'
import { channelStyles } from '../../../../items/channel-style'
import { decorations } from '../../../../items/decorations'
import { houseDesign } from '../../../../items/house-design'
import { type V3, Sculpt } from './shapes'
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

const things = [...Object.entries(houseDesign), ...Object.entries(decorations)]
const styles = Object.entries(channelStyles)

test.each([...things, ...styles])('%s is a sound model', (name, { draw }) => {
  const { spots, kinds, low } = measure(draw)
  expect(spots.every((spot) => spot.every(Number.isFinite)), `${name}: every number is a real one`).toBe(true)
  between(spots.length / 3, 12, 30000, `${name}: the number of triangles`)
  between(low, -0.1, 0.05, `${name}: the lowest point`)
  for (const color of ['#000000', '#ffffff']) {
    const other = measure(draw, color)
    expect(other.kinds, `${name}: the same shapes in every color`).toEqual(kinds)
    expect(other.spots, `${name}: the same places in every color, without chance`).toEqual(spots)
  }
})

test.each(things)('%s has the size of a garden thing', (name, item) => {
  const { top, out } = measure(item.draw)
  between(top, 0.4, 3, `${name}: the height`)
  between(out, 0.2, 1.3, `${name}: the distance from the middle to the edge`)
  if ('beside' in item) between(item.beside, 0.5, 1.2, `${name}: beside`)
  const town = 'fade' in item ? item : 'town' in item ? item.town : null
  if (!town) return
  between(town.fade, 0, 3, `${name}: fade`)
  between(town.solid, 0, 1, `${name}: solid`)
  between(town.size, 0.5, 1.3, `${name}: size`)
  between(town.reach, Math.max(top, out) * 0.6, 3.5, `${name}: reach`)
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

const models = import.meta.glob<string>('../../../../items/*.ts', { query: '?raw', import: 'default', eager: true })
const core = import.meta.glob<string>('./village/*.ts', { query: '?raw', import: 'default', eager: true })
test('every cut shape of an item has a name of its own', () => {
  const [mine, taken] = [models, core].map((files) => Object.values(files).flatMap((text) => [...text.matchAll(/\bcut\('([^']+)'/g)].map(([, name]) => name)))
  expect(mine.length).toBeGreaterThan(5)
  expect(mine.filter((name, i) => mine.indexOf(name) !== i || taken.includes(name))).toEqual([])
})
