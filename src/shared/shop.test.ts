import { expect, test } from 'vitest'
import { goodNames, goods, isPriced, isScenery, offers, pricedNames, scenery, sceneryIn, sceneryNames } from './shop'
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

test('every thing in the Shop can stand beside a house or in the town, never both', () => {
  expect(new Set(besideNames).size).toBe(besideNames.length)
  expect(new Set(decorNames).size).toBe(decorNames.length)
  for (const item of pricedNames) expect([besideNames.includes(item), isScenery(item)]).toEqual([true, false])
  for (const item of sceneryNames) expect([decorNames.includes(item), isPriced(item)]).toEqual([true, false])
})

test('the first decorations stay free, also those with the name of a thing beside a house', () => {
  expect(freeDecor.filter(isScenery)).toEqual([])
  expect(sceneryIn([[1, 'pine'], [2, 'pond'], [3, 'lamp'], [4, 'pond'], [5, 'arch']])).toEqual(['pond', 'arch'])
})
