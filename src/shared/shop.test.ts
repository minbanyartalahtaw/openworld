import { expect, test } from 'vitest'
import { channelStyles } from '../items/prices'
import { firstStyle, goodNames, goodOf, goods, goodsIn, isFree, isPriced, isScenery, offers, outdoors, pricedNames, scenery, sceneryNames, spotOf, styleNames, yardNames, yardOf } from './shop'
import { besideNames, decorNames, freeDecor } from './town'

test('every item has a key and a name of its own', () => {
  const names = goodNames.map((item) => offers[item].name)
  expect(new Set(names.map((name) => name.toLowerCase())).size).toBe(names.length)
  expect(goodNames.length).toBe(pricedNames.length + sceneryNames.length + styleNames.length)
  for (const item of goodNames) expect(item, item).toMatch(/^[a-z]{2,20}$/)
  for (const name of names) expect(name, name).toMatch(/^[A-Z][A-Za-z' ]{1,23}$/)
})

test('every price is fair, and each list goes from cheap to expensive', () => {
  const lists: Record<string, Record<string, { price: number }>> = { houseDesign: goods, decorations: scenery, channelStyles }
  for (const [list, items] of Object.entries(lists)) {
    const prices = Object.values(items).map(({ price }) => price)
    expect([...prices].sort((a, b) => a - b), `${list} goes from cheap to expensive`).toEqual(prices)
  }
  expect(goodNames.filter(isFree), 'only the first channel style is free').toEqual([firstStyle])
  for (const item of goodNames.filter((one) => !isFree(one))) {
    const { price } = offers[item]
    expect(price >= 50 && price <= 1000 && price % 25 === 0, `${item}: a price is 50 to 1000, in steps of 25`).toBe(true)
  }
})

test('every thing in the Shop can stand in the town, and those of House design also beside a house', () => {
  expect(new Set(besideNames).size).toBe(besideNames.length)
  expect(new Set(decorNames).size).toBe(decorNames.length)
  for (const item of pricedNames) expect([besideNames.includes(item), isScenery(item), decorNames.includes(spotOf(item))]).toEqual([true, false, true])
  for (const item of sceneryNames) expect([decorNames.includes(item), isPriced(item)]).toEqual([true, false])
  expect(yardNames.map(goodOf)).toEqual(outdoors)
})

test('the first decorations stay free, also those with the name of a thing beside a house', () => {
  expect(freeDecor.map(goodOf).filter(Boolean)).toEqual([])
  const [[plant], [one, two]] = [sceneryNames, outdoors]
  expect(goodsIn([[1, 'pine'], [2, plant], [3, 'lamp'], [4, yardOf(one)], [5, plant], [6, yardOf(two)]])).toEqual([plant, one, two])
})
