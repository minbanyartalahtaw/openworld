import { expect, test } from 'vitest'
import { Slots } from './slots'

const never = new AbortController().signal
const settled = async (promise: Promise<boolean>) => Promise.race([promise, new Promise((resolve) => setTimeout(resolve, 5, 'waiting'))])

test('the third waits when there are two places, and goes in when one leaves', async () => {
  const slots = new Slots(2)
  const all = [slots.take(never), slots.take(never), slots.take(never)]
  expect(await Promise.all(all.map(settled))).toEqual([true, true, 'waiting'])
  slots.leave()
  expect(await all[2]).toBe(true)
  expect(slots.full).toBe(true)
})

test('whoever gives up leaves the line and takes no place', async () => {
  const slots = new Slots(1)
  await slots.take(never)
  const stop = new AbortController()
  const [second, third] = [slots.take(stop.signal), slots.take(never)]
  stop.abort()
  expect(await second).toBe(false)
  slots.leave()
  expect(await third).toBe(true)
  slots.leave()
  expect(slots.full).toBe(false)
  expect(await slots.take(stop.signal)).toBe(false)
})

test('more places let the line in, fewer let nobody in until enough have left', async () => {
  const slots = new Slots(1)
  await slots.take(never)
  const [a, b] = [slots.take(never), slots.take(never)]
  slots.resize(3)
  expect(await Promise.all([a, b])).toEqual([true, true])
  slots.resize(1)
  const late = slots.take(never)
  slots.leave()
  slots.leave()
  expect(await settled(late)).toBe('waiting')
  slots.leave()
  expect(await late).toBe(true)
})
