import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { TownSnapshot } from '../../../shared/town'
import { Saver } from './saver'

const town = {} as TownSnapshot
beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

test('many quick changes become one save', async () => {
  const save = vi.fn(() => Promise.resolve())
  const saver = new Saver({ load: () => Promise.resolve(null), save }, () => town, 500)
  for (let i = 0; i < 5; i++) {
    saver.save()
    await vi.advanceTimersByTimeAsync(100)
  }
  expect(save).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(500)
  expect(save).toHaveBeenCalledTimes(1)
})

test('flush saves at once, and only when something waits', () => {
  const save = vi.fn(() => Promise.resolve())
  const saver = new Saver({ load: () => Promise.resolve(null), save }, () => town)
  saver.flush()
  expect(save).not.toHaveBeenCalled()
  saver.save()
  saver.flush()
  saver.flush()
  expect(save).toHaveBeenCalledTimes(1)
})

test('a failed save is noticed, and a later good one clears it', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const save = vi.fn<() => Promise<void>>().mockRejectedValueOnce(new Error('full')).mockResolvedValue()
  const saver = new Saver({ load: () => Promise.resolve(null), save }, () => town, 10)
  saver.save()
  await vi.advanceTimersByTimeAsync(20)
  expect(saver.ok).toBe(false)
  saver.save()
  await vi.advanceTimersByTimeAsync(20)
  expect(saver.ok).toBe(true)
})
