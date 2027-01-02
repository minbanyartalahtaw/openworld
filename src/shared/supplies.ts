import { type Wallet, goodOf, isPaving, offers, streetStyles } from './shop'
import { type Decor, type FreeDecor, type FreeStreet, type Street, freeDecor, freeStreets, streetNames } from './town'

interface Supply { name: string; base: number; pack: number; price: number }
export type FreeSupply = FreeDecor | FreeStreet
export type Supplied = FreeDecor | Street

export const streetPack = 200
/** `base` is what a town with ten houses needs, in every Ready layout, rounded up to the next ten. */
export const supplies = {
  oak: { name: 'Round tree', base: 20, pack: 20, price: 100 },
  lime: { name: 'Light tree', base: 10, pack: 20, price: 100 },
  pine: { name: 'Pine tree', base: 20, pack: 20, price: 100 },
  bush: { name: 'Bush', base: 20, pack: 20, price: 50 },
  flower: { name: 'Flowers', base: 50, pack: 20, price: 50 },
  rock: { name: 'Rock', base: 20, pack: 20, price: 50 },
  stump: { name: 'Stump', base: 10, pack: 20, price: 50 },
  lamp: { name: 'Lamp', base: 20, pack: 10, price: 50 },
  barrel: { name: 'Barrel', base: 10, pack: 10, price: 50 },
  crate: { name: 'Crate', base: 10, pack: 10, price: 50 },
  sand: { name: 'Sand brick', base: 150, pack: streetPack, price: 100 },
  cobble: { name: 'Cobblestone', base: 130, pack: streetPack, price: 100 },
  brick: { name: 'Red brick', base: 80, pack: streetPack, price: 100 },
  plank: { name: 'Wood planks', base: 50, pack: streetPack, price: 100 },
  slab: { name: 'White stone', base: 100, pack: streetPack, price: 100 },
  dirt: { name: 'Dirt path', base: 190, pack: streetPack, price: 100 }
} as const satisfies Record<FreeSupply, Supply>

export const freeSupplies: readonly FreeSupply[] = [...freeDecor, ...freeStreets]
export const suppliedNames: readonly Supplied[] = [...freeDecor, ...streetNames]
export const isFreeSupply = (item: string): item is FreeSupply => Object.hasOwn(supplies, item)
export const isStreet = (item: string): item is Street => streetNames.some((one) => one === item)
export const isSupplied = (item: string): item is Supplied => isFreeSupply(item) || isPaving(item)

export const packOf = (item: Decor | Street): { name: string; pack: number; price: number } => {
  if (isFreeSupply(item)) return supplies[item]
  if (isPaving(item)) return { ...streetStyles[item], pack: streetPack }
  return { ...offers[goodOf(item)!], pack: 1 }
}
export const baseOf = (item: Supplied): number => (isFreeSupply(item) ? supplies[item].base : 0)
export const stockOf = ({ pieces, more }: Pick<Wallet, 'pieces' | 'more'>, item: Decor | Street): number => {
  const good = goodOf(item)
  if (good) return pieces[good] ?? 0
  return isSupplied(item) ? baseOf(item) + (more[item] ?? 0) : 0
}
export const tally = (names: Iterable<Decor | Street>): Map<Decor | Street, number> => {
  const used = new Map<Decor | Street, number>()
  for (const name of names) used.set(name, (used.get(name) ?? 0) + 1)
  return used
}
