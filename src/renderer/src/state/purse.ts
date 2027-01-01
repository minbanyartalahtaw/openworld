import { type ChannelStyle, type Good, type Wallet, decorLimits, goodOf, isDesign, isFree, isHero, isPaving } from '../../../shared/shop'
import type { AgentKind, Decor, Hero, Street } from '../../../shared/town'
import { api } from './store'

export const purse: Wallet = { burn: 0, owned: [], pieces: {} }
export const hearPurse = (wallet: Wallet) => { Object.assign(purse, wallet) }
export const loadPurse = async () => hearPurse(await api().shop.load())
export const buy = async (item: Good) => hearPurse(await api().shop.buy({ item }))
export const mayWear = (kind: AgentKind) => !isDesign(kind) || purse.owned.includes(kind)
export const mayPlay = (hero: Hero) => !isHero(hero) || purse.owned.includes(hero)
export const mayPlace = (item: Decor) => {
  const good = goodOf(item)
  return !good || purse.owned.includes(good)
}
export const mayPave = (street: Street) => !isPaving(street) || purse.owned.includes(street)
export const mayMeet = (style: ChannelStyle) => isFree(style) || purse.owned.includes(style)
const fromShop = (item: Decor) => goodOf(item) !== null
const countOf = (decor: Map<number, Decor>, counts: (item: Decor) => boolean) => [...decor.values()].filter(counts).length
export const leftOf = (item: Decor, decor: Map<number, Decor>) => {
  const good = goodOf(item)
  return good ? Math.max(0, (purse.pieces[good] ?? 0) - countOf(decor, (one) => one === item)) : Infinity
}
export const leftText = (item: Decor, decor: Map<number, Decor>) => `${leftOf(item, decor) || 'None'} left`
export const roomFor = (item: Decor, decor: Map<number, Decor>, wanted: number[]) => {
  const shop = fromShop(item)
  let left = leftOf(item, decor)
  let space = decorLimits[shop ? 'shop' : 'free'] - countOf(decor, (one) => fromShop(one) === shop)
  let short: 'left' | 'space' | null = null
  const cells = wanted.filter((k) => {
    const old = decor.get(k)
    if (old === item) return false
    const swap = old !== undefined && fromShop(old) === shop
    if (left < 1 || (!swap && space < 1)) {
      short = left < 1 ? 'left' : 'space'
      return false
    }
    left--
    if (!swap) space--
    return true
  })
  return { cells, short: short as 'left' | 'space' | null }
}
export const onlyMine = (decor: Map<number, Decor>) => {
  const mine = new Map<number, Decor>()
  for (const item of new Set(decor.values())) for (const k of roomFor(item, mine, [...decor].flatMap(([k, one]) => (one === item ? k : []))).cells) mine.set(k, item)
  return mine
}
