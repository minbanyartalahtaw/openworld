import { type ChannelStyle, type Good, type Wallet, decorLimits, goodOf, isDesign, isFree, isHero, isPaving } from '../../../shared/shop'
import { type FreeSupply, isStreet, stockOf } from '../../../shared/supplies'
import { type AgentKind, type Decor, type Hero, type Street, freeStreets } from '../../../shared/town'
import { api } from './store'

export const purse: Wallet = { burn: 0, owned: [], pieces: {}, more: {} }
export const hearPurse = (wallet: Wallet) => { Object.assign(purse, wallet) }
export const loadPurse = async () => hearPurse(await api().shop.load())
export const buy = async (item: Good) => hearPurse(await api().shop.buy({ item }))
export const buyMore = async (item: FreeSupply) => hearPurse(await api().shop.more({ item }))
export const mayWear = (kind: AgentKind) => !isDesign(kind) || purse.owned.includes(kind)
export const mayPlay = (hero: Hero) => !isHero(hero) || purse.owned.includes(hero)
export const mayPlace = (item: Decor) => {
  const good = goodOf(item)
  return !good || purse.owned.includes(good)
}
export const mayPave = (street: Street) => !isPaving(street) || purse.owned.includes(street)
export const mayMeet = (style: ChannelStyle) => isFree(style) || purse.owned.includes(style)
type Item = Decor | Street
type Cells = ReadonlyMap<number, Item>
const fromShop = (item: Item) => goodOf(item) !== null
const countOf = (cells: Cells, counts: (item: Item) => boolean) => [...cells.values()].filter(counts).length
export const leftOf = (item: Item, cells: Cells) => Math.max(0, stockOf(purse, item) - countOf(cells, (one) => one === item))
export const numberOf = (n: number) => n.toLocaleString('en-US')
export const leftText = (item: Item, cells: Cells) => `${numberOf(leftOf(item, cells)).replace(/^0$/, 'None')} left`
export const roomFor = (item: Item, cells: Cells, wanted: number[]) => {
  const shop = fromShop(item)
  let left = leftOf(item, cells)
  let space = isStreet(item) ? Infinity : decorLimits[shop ? 'shop' : 'free'] - countOf(cells, (one) => fromShop(one) === shop)
  let short: 'left' | 'space' | null = null
  const fit = wanted.filter((k) => {
    const old = cells.get(k)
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
  return { cells: fit, short: short as 'left' | 'space' | null }
}
export const onlyMine = <T extends Item>(cells: ReadonlyMap<number, T>) => {
  const mine = new Map<number, T>()
  for (const item of new Set(cells.values())) for (const k of roomFor(item, mine, [...cells].flatMap(([k, one]) => (one === item ? k : []))).cells) mine.set(k, item)
  return mine
}
export const myStreets = (roads: ReadonlyMap<number, Street>) => {
  const mine = onlyMine(roads)
  const rest = () => [...roads.keys()].filter((k) => !mine.has(k))
  const swapped = rest().length
  for (const street of freeStreets) for (const k of roomFor(street, mine, rest()).cells) mine.set(k, street)
  return { roads: mine, swapped, lost: rest().length }
}
