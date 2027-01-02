import { expect, test } from 'vitest'
import { goodNames, offers, pavingNames, placedNames } from './shop'
import { freeSupplies, packOf, stockOf, streetPack, suppliedNames, supplies } from './supplies'
import { decorNames, freeDecor, freeStreets, streetNames } from './town'

test('every simple thing and street has a name, a start and a pack', () => {
  expect(Object.keys(supplies)).toEqual([...freeDecor, ...freeStreets])
  const names = [...freeSupplies.map((item) => supplies[item].name), ...goodNames.map((item) => offers[item].name)]
  expect(new Set(names).size).toBe(names.length)
  for (const item of freeSupplies) {
    const { base, pack, price } = supplies[item]
    expect(base > 0 && pack > 0 && price >= 50 && price % 25 === 0, item).toBe(true)
  }
})

test('every thing on the map has a number', () => {
  const none = { pieces: {}, more: {} }
  for (const item of [...decorNames, ...streetNames]) expect(Number.isInteger(stockOf(none, item)), item).toBe(true)
  expect(stockOf(none, 'pine')).toBe(supplies.pine.base)
  expect(stockOf({ pieces: { pine: 3 }, more: { pine: 20 } }, 'pine')).toBe(supplies.pine.base + 20)
  expect(stockOf({ pieces: { pine: 3 }, more: { pine: 20 } }, 'beside-pine')).toBe(3)
  expect(stockOf(none, pavingNames[0])).toBe(0)
  expect(suppliedNames).toEqual([...freeDecor, ...streetNames])
  expect(packOf(placedNames[0]).pack).toBe(1)
  expect(packOf(pavingNames[0]).pack).toBe(streetPack)
})
