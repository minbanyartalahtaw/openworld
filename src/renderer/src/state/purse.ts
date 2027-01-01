import { type ChannelStyle, type Good, type Wallet, goodOf, isDesign, isFree, isPaving } from '../../../shared/shop'
import type { AgentKind, Decor, Street } from '../../../shared/town'
import { api } from './store'

export const purse: Wallet = { burn: 0, owned: [], pieces: {} }
export const hearPurse = (wallet: Wallet) => { Object.assign(purse, wallet) }
export const loadPurse = async () => hearPurse(await api().shop.load())
export const buy = async (item: Good) => hearPurse(await api().shop.buy({ item }))
export const mayWear = (kind: AgentKind) => !isDesign(kind) || purse.owned.includes(kind)
export const mayPlace = (item: Decor) => {
  const good = goodOf(item)
  return !good || purse.owned.includes(good)
}
export const mayPave = (street: Street) => !isPaving(street) || purse.owned.includes(street)
export const mayMeet = (style: ChannelStyle) => isFree(style) || purse.owned.includes(style)
