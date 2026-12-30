import { expect, test } from 'vitest'
import { agentDesigns, channelStyles } from '../items/prices'
import { designNames, firstStyle, goodNames, goodOf, goodsIn, isFree, offers, placedNames, scenery, sceneryNames, styleNames } from './shop'
import { agentKinds, decorNames, freeDecor, freeKinds } from './town'

test('every item has a key and a name of its own', () => {
  const names = goodNames.map((item) => offers[item].name)
  expect(new Set(names.map((name) => name.toLowerCase())).size).toBe(names.length)
  expect(goodNames.length).toBe(designNames.length + sceneryNames.length + styleNames.length)
  for (const item of goodNames) expect(item, item).toMatch(/^[a-z]{2,20}$/)
  for (const name of names) expect(name, name).toMatch(/^[A-Z][A-Za-z' ]{1,23}$/)
})

test('every price is fair, and each list goes from cheap to expensive', () => {
  const lists: Record<string, Record<string, { price: number }>> = { agentDesigns, decorations: scenery, channelStyles }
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

test('every decoration can stand in the town under a name of its own', () => {
  expect(new Set(decorNames).size).toBe(decorNames.length)
  expect(decorNames).toEqual([...freeDecor, ...placedNames])
  expect(placedNames.map(goodOf)).toEqual(sceneryNames)
})

test('an agent design is a look of its own beside the free ones', () => {
  expect(agentKinds).toEqual([...freeKinds, ...designNames])
  expect(new Set(agentKinds).size).toBe(agentKinds.length)
  for (const item of designNames) expect(agentDesigns[item].carries, item).toMatch(/^[A-Z][a-z ]{2,20}$/)
})

test('the first decorations stay free, and names in saved towns keep their meaning', () => {
  expect(freeDecor.map(goodOf).filter(Boolean)).toEqual([])
  for (const spot of placedNames.filter((name) => name.startsWith('beside-'))) {
    const item = spot.replace('beside-', '')
    expect(goodsIn([[1, 'pine'], [2, spot], [3, 'lamp'], [4, spot], [5, item]])).toEqual([item])
  }
})
