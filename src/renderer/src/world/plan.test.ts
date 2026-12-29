import { expect, test } from 'vitest'
import type { Street } from '../../../shared/town'
import { cols, exits, key, rows, townPlan } from './plan'

const street = (...rects: [number, number, number, number][]) => {
  const roads = new Map<number, Street>()
  for (const [i0, j0, i1, j1] of rects) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) roads.set(key(i, j), 'slab')
  return roads
}

test('a street that goes up to the wall leaves the town', () => {
  expect(exits(street([10, 0, 11, 8]))).toEqual([{ i: 10, j: 0, di: 0, dj: -1 }, { i: 11, j: 0, di: 0, dj: -1 }])
  expect(exits(street([cols - 5, 20, cols - 1, 20]))).toEqual([{ i: cols - 1, j: 20, di: 1, dj: 0 }])
  expect(exits(street([0, rows - 1, 0, rows - 1]))).toHaveLength(2)
})

test('a street along the wall stays in the town', () => {
  expect(exits(street([10, 0, 20, 1], [10, 0, 11, 8], [19, 0, 20, 8]))).toEqual([])
  expect(exits(street([0, 0, cols - 1, 0], [0, 0, 0, rows - 1], [cols - 1, 0, cols - 1, rows - 1], [0, rows - 1, cols - 1, rows - 1]))).toEqual([])
  expect(exits(street([30, 0, 45, 12]))).toEqual([])
})

test('a new town has no way out until a street reaches the wall', () => {
  expect(exits(townPlan().roads)).toEqual([])
})
