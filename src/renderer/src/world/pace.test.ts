import { expect, test } from 'vitest'
import { Pace } from './pace'

/** Counts the frames drawn in one second on a screen with the given refresh rate. */
const drawn = (pace: Pace, hz: number, from = 5000) => {
  let n = 0
  for (let i = 0; i < hz; i++) if (pace.ready(from + (i * 1000) / hz)) n++
  return n
}

test('movement runs at up to 60 frames a second, whatever the screen', () => {
  for (const hz of [60, 120, 144, 180, 240]) {
    const pace = new Pace()
    pace.wake(5000, 5000)
    expect(drawn(pace, hz)).toBeGreaterThanOrEqual(58)
    expect(drawn(pace, hz, 6000)).toBeLessThanOrEqual(61)
  }
})

test('a calm town runs at about 20', () => {
  const n = drawn(new Pace(), 180)
  expect(n).toBeGreaterThanOrEqual(18)
  expect(n).toBeLessThanOrEqual(21)
})

test('waking up draws right away instead of waiting for the calm frame', () => {
  const pace = new Pace()
  expect(pace.ready(1000)).toBe(true)
  expect(pace.rest(1001)).toBeGreaterThan(20)
  pace.wake(1010)
  expect(pace.rest(1010)).toBe(0)
  expect(pace.ready(1027)).toBe(true)
})
