import { expect, test } from 'vitest'
import { tellDay, ticks, usageGraph } from './graph'

const now = new Date(2026, 11, 31, 15)
const day = (tokens: number) => ({ answers: tokens ? 1 : 0, tokens, usd: tokens / 1000 })
const days = Array.from({ length: 60 }, (_, i) => day(i * 10))

test('the side of the graph has round numbers that reach the highest day', () => {
  expect(ticks(226_000)).toEqual([0, 100_000, 200_000, 300_000])
  expect(ticks(300)).toEqual([0, 100, 200, 300])
  expect(ticks(1)).toEqual([0, 1])
  for (const most of [1, 7, 99, 1234, 56_789, 1_400_000]) {
    expect(ticks(most).at(-1)).toBeGreaterThanOrEqual(most)
    expect(ticks(most).length).toBeLessThan(6)
  }
})

test('each choice shows its own number of days, and today is the last one', () => {
  for (const span of [7, 30, 60] as const) {
    const html = usageGraph(days, span, now)
    expect(html.match(/class="trend" d="([^"]*)"/)![1].split('L')).toHaveLength(span)
    expect(html).toContain(`data-span="${span}" aria-pressed="true"`)
    expect(html).toContain('>Today</span></div>')
  }
  expect(usageGraph(days, 7, now)).toContain('3.9K tokens')
})

test('one day is told in short words', () => {
  expect(tellDay(days, 59, now)).toEqual(['590 tokens', 'Today · 1 answer · $0.59'])
  expect(tellDay(days, 58, now)[1]).toContain('30 Dec')
})

test('without use there is no line', () => {
  expect(usageGraph([day(0), day(0)], 7, now)).toContain('Nothing used in this time.')
  expect(usageGraph(null, 7, now)).toContain('Looking…')
})
