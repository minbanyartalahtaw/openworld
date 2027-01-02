import type { Supplied } from './supplies'
import { agentDesigns as designs, channelStyles, decorations as scenery, mainCharacters as heroes, streetStyles } from '../items/prices'

interface Offer { name: string; price: number }
export { designs, heroes, scenery, streetStyles }

export type AgentDesign = keyof typeof designs
export const designNames = Object.keys(designs) as AgentDesign[]
export const isDesign = (item: string | null | undefined): item is AgentDesign => designNames.some((one) => one === item)

export type HeroDesign = keyof typeof heroes
export const heroNames = Object.keys(heroes) as HeroDesign[]
export const isHero = (item: string | null | undefined): item is HeroDesign => heroNames.some((one) => one === item)

export type Scenery = keyof typeof scenery
export const sceneryNames = Object.keys(scenery) as Scenery[]

const moved = ['flowers', 'mailbox', 'crates', 'pine', 'bench', 'campfire', 'snowman', 'well', 'fountain'] as const
type Moved = Extract<Scenery, (typeof moved)[number]>
export type Placed = Exclude<Scenery, Moved> | `beside-${Moved}`
const isMoved = (item: Scenery): item is Moved => moved.some((one) => one === item)
export const placeOf = (item: Scenery): Placed => (isMoved(item) ? `beside-${item}` : item)
export const placedNames = sceneryNames.map(placeOf)
export type Pieces = Partial<Record<Scenery, number>>

export type StreetStyle = keyof typeof streetStyles
export const pavingNames = Object.keys(streetStyles) as StreetStyle[]
export const isScenery = (item: Good): item is Scenery => sceneryNames.some((one) => one === item)
export const isPaving = (street: string): street is StreetStyle => pavingNames.some((one) => one === street)

export type ChannelStyle = keyof typeof channelStyles
export const styleNames = Object.keys(channelStyles) as ChannelStyle[]
export const firstStyle = styleNames[0]
export const knownStyle = (style: unknown): ChannelStyle => styleNames.find((one) => one === style) ?? firstStyle

export type Good = AgentDesign | HeroDesign | Scenery | StreetStyle | ChannelStyle
export const goodOf = (decor: string): Scenery | null => sceneryNames.find((item) => placeOf(item) === decor) ?? null
export const goodsIn = (decor: Iterable<readonly [number, string]>) => [...new Set([...decor].map(([, name]) => goodOf(name)))].filter((item) => item !== null)
export const countGoods = (decor: Iterable<readonly [number, string]>): Pieces => {
  const pieces: Pieces = {}
  for (const [, name] of decor) {
    const item = goodOf(name)
    if (item) pieces[item] = (pieces[item] ?? 0) + 1
  }
  return pieces
}
export const goodsOf = ({ decor, roads }: { decor: Iterable<readonly [number, string]>; roads: Iterable<readonly [number, string]> }): Good[] =>
  [...goodsIn(decor), ...new Set([...roads].map(([, name]) => name).filter(isPaving))]
export const offers: Record<Good, Offer> = { ...designs, ...heroes, ...scenery, ...streetStyles, ...channelStyles }
export const goodNames = Object.keys(offers) as Good[]
export const isFree = (item: Good) => offers[item].price === 0
export const isForSale = (item: string | null | undefined): item is Good => goodNames.some((one) => one === item && !isFree(one))

export const burnRules = { gift: 100, answer: 5 }
export const decorLimits = { free: 1500, shop: 300 }

export type More = Partial<Record<Supplied, number>>
export interface Wallet { burn: number; owned: Good[]; pieces: Pieces; more: More }
