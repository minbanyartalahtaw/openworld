import { beforeEach, expect, test } from 'vitest'
import { decorLimits, pavingNames, placeOf, sceneryNames } from '../../../shared/shop'
import { type Decor, type Street, freeDecor } from '../../../shared/town'
import { supplies } from '../../../shared/supplies'
import { leftOf, leftText, myStreets, onlyMine, purse, roomFor } from './purse'

const [one, two] = sceneryNames
const [first, second] = [placeOf(one), placeOf(two)]
const filled = (n: number, item: Decor, from = 0) => new Map(Array.from({ length: n }, (_, i) => [from + i, item] as const))

beforeEach(() => { Object.assign(purse, { burn: 0, owned: [one, two], pieces: { [one]: 3, [two]: 1 }, more: {} }) })

test('only as many as are left can be placed, and an erased one comes back', () => {
  const town = filled(2, first)
  expect(leftText(first, town)).toBe('1 left')
  expect(roomFor(first, town, [0, 10, 11])).toEqual({ cells: [10], short: 'left' })
  town.set(10, first)
  expect(leftText(first, town)).toBe('None left')
  town.delete(0)
  expect(leftOf(first, town)).toBe(1)
  expect(leftOf('oak', town)).toBe(supplies.oak.base)
})

test('simple things and streets have a number, and packs add to it', () => {
  const { base } = supplies.oak
  expect(leftOf('oak', filled(base - 1, 'oak'))).toBe(1)
  expect(roomFor('oak', filled(base - 1, 'oak'), [5000, 5001])).toEqual({ cells: [5000], short: 'left' })
  purse.more = { oak: 20 }
  expect(leftText('oak', filled(base, 'oak'))).toBe('20 left')
  expect(leftText('sand', new Map())).toBe('150 left')
  const roads = new Map<number, Street>(Array.from({ length: supplies.sand.base }, (_, i) => [i, 'sand']))
  expect(roomFor('sand', roads, [0, 5000])).toEqual({ cells: [], short: 'left' })
  expect(roomFor('cobble', roads, [0, 5000])).toEqual({ cells: [0, 5000], short: null })
})

test('streets of an opened map get another look when there are not enough squares', () => {
  const [style] = pavingNames
  const roads = new Map<number, Street>(Array.from({ length: 300 }, (_, i) => [i, style as Street]))
  expect(myStreets(roads)).toMatchObject({ swapped: 300, lost: 0 })
  purse.more = { [style]: 200 }
  const mine = myStreets(roads)
  expect(mine).toMatchObject({ swapped: 100, lost: 0 })
  expect([...mine.roads.values()].filter((one) => one === 'sand')).toHaveLength(100)
  const all = Object.values(supplies).slice(freeDecor.length).reduce((sum, { base }) => sum + base, 0)
  expect(myStreets(new Map<number, Street>(Array.from({ length: all + 5 }, (_, i) => [i, 'sand']))).lost).toBe(5)
})

test('a full town takes nothing more, but one thing can replace another of its kind', () => {
  purse.pieces = { [one]: 1000, [two]: 5 }
  const town = filled(decorLimits.shop - 1, first)
  expect(roomFor(first, town, [5000, 5001])).toEqual({ cells: [5000], short: 'space' })
  town.set(5000, first)
  expect(roomFor(second, town, [0, 5001])).toEqual({ cells: [0], short: 'space' })
  expect(roomFor('oak', town, [0, 5001]).cells).toEqual([0, 5001])
  purse.more = { oak: 2000 }
  const wood = filled(decorLimits.free, 'oak')
  expect(roomFor('pine', wood, [0, 5000])).toEqual({ cells: [0], short: 'space' })
})

test('an opened map keeps what the user has and leaves out the rest', () => {
  const map = new Map([...filled(5, first), ...filled(2, second, 10), ...filled(4, 'oak', 20)])
  const mine = onlyMine(map)
  expect([...mine.keys()].sort((a, b) => a - b)).toEqual([0, 1, 2, 10, 20, 21, 22, 23])
})
