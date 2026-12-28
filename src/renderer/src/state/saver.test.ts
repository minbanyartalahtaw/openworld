import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Saver, part } from './saver'

const make = () => {
  const [town, me] = [{ time: 'morning', color: 'red' }, { tasks: ['Rest'] }]
  const sendTown = vi.fn<(changed: Partial<typeof town>) => Promise<void>>().mockResolvedValue()
  const sendMe = vi.fn<(changed: Partial<typeof me>) => Promise<void>>().mockResolvedValue()
  const saver = new Saver(() => [part('town', town, sendTown), part('me', me, sendMe)], 500)
  saver.settle()
  return { town, me, sendTown, sendMe, saver }
}
beforeEach(() => { vi.useFakeTimers() })
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('many quick changes become one save, with only what changed', async () => {
  const { town, sendTown, sendMe, saver } = make()
  for (const time of ['afternoon', 'evening', 'midnight']) {
    town.time = time
    saver.save()
    await vi.advanceTimersByTimeAsync(100)
  }
  expect(sendTown).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(500)
  expect(sendTown.mock.calls.map(([changed]) => changed)).toEqual([{ time: 'midnight' }])
  expect(sendMe).not.toHaveBeenCalled()
})

test('changes inside a list are noticed too', async () => {
  const { me, sendMe, saver } = make()
  me.tasks.push('Sing')
  saver.save()
  await saver.flush()
  expect(sendMe).toHaveBeenCalledTimes(1)
})

test('flush saves at once, and only when something waits', async () => {
  const { town, sendTown, saver } = make()
  town.color = 'blue'
  await saver.flush()
  expect(sendTown).not.toHaveBeenCalled()
  saver.save()
  await saver.flush()
  await saver.flush()
  expect(sendTown).toHaveBeenCalledTimes(1)
})

test('flush waits until the save is on disk', async () => {
  const { town, sendTown, saver } = make()
  let written = () => {}
  sendTown.mockReturnValue(new Promise((resolve) => { written = resolve }))
  town.color = 'blue'
  saver.save()
  let done = false
  void saver.flush()
  void saver.flush().then(() => { done = true })
  await vi.advanceTimersByTimeAsync(10)
  expect(done).toBe(false)
  written()
  await vi.advanceTimersByTimeAsync(10)
  expect(done).toBe(true)
})

test('a failed save is noticed, and sent again with the next one', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const { town, sendTown, saver } = make()
  sendTown.mockRejectedValueOnce(new Error('full'))
  town.color = 'blue'
  saver.save()
  await vi.advanceTimersByTimeAsync(600)
  expect(saver.ok).toBe(false)
  await saver.flush()
  expect(saver.ok).toBe(true)
  expect(sendTown.mock.calls.map(([changed]) => changed)).toEqual([{ color: 'blue' }, { color: 'blue' }])
})

test('a part that was not on disk yet is written whole', async () => {
  const { sendTown, sendMe, saver } = make()
  saver.settle(['town'])
  saver.save()
  await saver.flush()
  expect(sendTown.mock.calls[0][0]).toEqual({ time: 'morning', color: 'red' })
  expect(sendMe).not.toHaveBeenCalled()
})
