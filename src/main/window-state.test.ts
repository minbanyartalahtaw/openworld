import { expect, test } from 'vitest'
import { readWindowState } from './window-state'

const screens = [{ x: 0, y: 0, width: 1920, height: 1080 }]
const good = { x: 100, y: 50, width: 1280, height: 800, maximized: false }

test('keeps a valid state', () => {
  expect(readWindowState(good, screens)).toEqual(good)
})

test('rejects off-screen and too-small windows', () => {
  expect(readWindowState({ ...good, x: 5000 }, screens)).toBeNull()
  expect(readWindowState({ ...good, y: -790 }, screens)).toBeNull()
  expect(readWindowState({ ...good, width: 10 }, screens)).toBeNull()
})

test('rejects malformed data', () => {
  for (const raw of [null, 'x', [], {}, { ...good, x: '1' }, { ...good, y: 1.5 }]) {
    expect(readWindowState(raw, screens)).toBeNull()
  }
})
