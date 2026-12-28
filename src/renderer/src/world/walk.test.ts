import { expect, test } from 'vitest'
import { Walk } from './walk'

/** How close a way comes to a point. */
const gap = (way: [number, number][], from: [number, number], [x, z]: [number, number]) => {
  let least = Infinity
  let at = from
  for (const next of way) {
    for (let t = 0; t <= 1; t += 0.02) least = Math.min(least, Math.hypot(at[0] + (next[0] - at[0]) * t - x, at[1] + (next[1] - at[1]) * t - z))
    at = next
  }
  return least
}

test('a way goes around people, and leaves the map as it was', () => {
  const walk = new Walk(-10, -10, 10, 10)
  const [from, to, person] = [[-6, 0.1], [6, 0.1], [0, 0.1]] as [number, number][]
  expect(walk.path(from, to)).toEqual([to])
  expect(gap(walk.path(from, to, [person]), from, person)).toBeGreaterThan(0.95)
  expect(walk.path(from, to)).toEqual([to])
})

test('where there is only one way, it stays a way', () => {
  const walk = new Walk(-10, -10, 10, 10)
  walk.box(0, -6, 0.6, 5)
  walk.box(0, 5.8, 0.6, 5)
  expect(walk.path([-6, 0], [6, 0], [[0, 0]]).at(-1)).toEqual([6, 0])
})
