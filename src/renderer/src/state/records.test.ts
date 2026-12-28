import { expect, test } from 'vitest'
import { sumParts } from './records'

test('usage is shown in short numbers', () => {
  expect(sumParts({ answers: 5, tokens: 18_568, usd: 0.11 })).toEqual([['5', 'answers'], ['18.6K', 'tokens'], ['$0.11', 'estimated cost']])
  expect(sumParts({ answers: 1, tokens: 940, usd: 0.004 })).toEqual([['1', 'answer'], ['940', 'tokens'], ['< $0.01', 'estimated cost']])
})
