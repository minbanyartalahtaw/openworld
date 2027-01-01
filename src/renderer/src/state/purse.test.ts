import { beforeEach, expect, test } from 'vitest'
import { decorLimits, placeOf, sceneryNames } from '../../../shared/shop'
import type { Decor } from '../../../shared/town'
import { leftOf, leftText, onlyMine, purse, roomFor } from './purse'

const [one, two] = sceneryNames
const [first, second] = [placeOf(one), placeOf(two)]
const filled = (n: number, item: Decor, from = 0) => new Map(Array.from({ length: n }, (_, i) => [from + i, item] as const))

beforeEach(() => { Object.assign(purse, { burn: 0, owned: [one, two], pieces: { [one]: 3, [two]: 1 } }) })

test('only as many as are left can be placed, and an erased one comes back', () => {
  const town = filled(2, first)
  expect(leftText(first, town)).toBe('1 left')
  expect(roomFor(first, town, [0, 10, 11])).toEqual({ cells: [10], short: 'left' })
  town.set(10, first)
  expect(leftText(first, town)).toBe('None left')
  town.delete(0)
  expect(leftOf(first, town)).toBe(1)
  expect(leftOf('oak', town)).toBe(Infinity)
})

test('a full town takes nothing more, but one thing can replace another of its kind', () => {
  purse.pieces = { [one]: 1000, [two]: 5 }
  const town = filled(decorLimits.shop - 1, first)
  expect(roomFor(first, town, [5000, 5001])).toEqual({ cells: [5000], short: 'space' })
  town.set(5000, first)
  expect(roomFor(second, town, [0, 5001])).toEqual({ cells: [0], short: 'space' })
  expect(roomFor('oak', town, [0, 5001]).cells).toEqual([0, 5001])
  const wood = filled(decorLimits.free, 'oak')
  expect(roomFor('pine', wood, [0, 5000])).toEqual({ cells: [0], short: 'space' })
})

test('an opened map keeps what the user has and leaves out the rest', () => {
  const map = new Map([...filled(5, first), ...filled(2, second, 10), ...filled(4, 'oak', 20)])
  const mine = onlyMine(map)
  expect([...mine.keys()].sort((a, b) => a - b)).toEqual([0, 1, 2, 10, 20, 21, 22, 23])
})
