import { channelStyles, decorations as scenery, houseDesign as goods } from '../items/prices'

interface Offer { name: string; price: number }
export { goods, scenery }

export type Priced = keyof typeof goods
export const pricedNames = Object.keys(goods) as Priced[]
export const isPriced = (item: string | null | undefined): item is Priced => pricedNames.some((one) => one === item)

export type Scenery = keyof typeof scenery
export const sceneryNames = Object.keys(scenery) as Scenery[]
export const isScenery = (item: string | null | undefined): item is Scenery => sceneryNames.some((one) => one === item)

export type ChannelStyle = keyof typeof channelStyles
export const styleNames = Object.keys(channelStyles) as ChannelStyle[]
export const firstStyle = styleNames[0]
export const knownStyle = (style: unknown): ChannelStyle => styleNames.find((one) => one === style) ?? firstStyle

const doubled = ['lamp', 'barrel'] as const
export type Doubled = (typeof doubled)[number]
export type Outdoor = Exclude<Priced, Doubled>
export type Yard = `beside-${Outdoor}`
const isDoubled = (item: string): item is Doubled => doubled.some((one) => one === item)
export const outdoors = pricedNames.filter((item): item is Outdoor => !isDoubled(item))
export const yardOf = <T extends Outdoor>(item: T) => `beside-${item}` as const
export const yardNames: Yard[] = outdoors.map((item) => yardOf(item))
export const spotOf = (item: Priced): Yard | Doubled => (isDoubled(item) ? item : yardOf(item))

export type Good = Priced | Scenery | ChannelStyle
export const goodOf = (decor: string): Good | null => (isScenery(decor) ? decor : outdoors.find((item) => yardOf(item) === decor) ?? null)
export const goodsIn = (decor: Iterable<readonly [number, string]>) => [...new Set([...decor].map(([, name]) => goodOf(name)))].filter((item) => item !== null)
export const offers: Record<Good, Offer> = { ...goods, ...scenery, ...channelStyles }
export const goodNames = Object.keys(offers) as Good[]
export const isFree = (item: Good) => offers[item].price === 0
export const isForSale = (item: string | null | undefined): item is Good => goodNames.some((one) => one === item && !isFree(one))

export const burnRules = { gift: 50, answer: 5 }

export interface Wallet { burn: number; owned: Good[] }
