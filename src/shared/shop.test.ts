import { expect, test } from 'vitest'
import { goodNames, goodOf, goods, goodsIn, isPriced, isScenery, offers, pricedNames, scenery, sceneryNames, spotOf, yardNames } from './shop'
import { besideNames, decorNames, freeDecor } from './town'

test('every thing in the Shop has its own name and a fair price, cheapest first', () => {
  const names = goodNames.map((item) => offers[item].name)
  expect(new Set(names).size).toBe(names.length)
  expect(goodNames.length).toBe(pricedNames.length + sceneryNames.length)
  for (const list of [Object.values(goods), Object.values(scenery)]) {
    const prices = list.map(({ price }) => price)
    for (const price of prices) expect(Number.isInteger(price) && price > 0).toBe(true)
    expect([...prices].sort((a, b) => a - b)).toEqual(prices)
  }
})

test('every thing in the Shop can stand in the town, and those of House design also beside a house', () => {
  expect(new Set(besideNames).size).toBe(besideNames.length)
  expect(new Set(decorNames).size).toBe(decorNames.length)
  for (const item of pricedNames) expect([besideNames.includes(item), isScenery(item), decorNames.includes(spotOf(item))]).toEqual([true, false, true])
  for (const item of sceneryNames) expect([decorNames.includes(item), isPriced(item)]).toEqual([true, false])
  expect(yardNames.map(goodOf)).toEqual(pricedNames.filter((item) => item !== 'lamp' && item !== 'barrel'))
})

test('the first decorations stay free, also those with the name of a thing beside a house', () => {
  expect(freeDecor.map(goodOf).filter(Boolean)).toEqual([])
  expect(goodsIn([[1, 'pine'], [2, 'pond'], [3, 'lamp'], [4, 'beside-pine'], [5, 'pond'], [6, 'beside-mailbox']])).toEqual(['pond', 'pine', 'mailbox'])
})
