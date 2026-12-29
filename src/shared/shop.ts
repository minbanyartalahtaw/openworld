interface Offer { name: string; price: number }

export const goods = {
  barrel: { name: 'Barrel', price: 50 },
  flowers: { name: 'Flower cart', price: 50 },
  mailbox: { name: 'Mailbox', price: 75 },
  crates: { name: 'Fruit crates', price: 100 },
  lamp: { name: 'Lamp', price: 100 },
  pine: { name: 'Star pine', price: 150 },
  bench: { name: 'Cat bench', price: 200 },
  campfire: { name: 'Campfire', price: 200 },
  snowman: { name: 'Snowman', price: 250 },
  well: { name: 'Wishing well', price: 300 },
  fountain: { name: 'Fountain', price: 500 }
} as const satisfies Record<string, Offer>
export type Priced = keyof typeof goods
export const pricedNames = Object.keys(goods) as Priced[]
export const isPriced = (item: string | null | undefined): item is Priced => pricedNames.some((one) => one === item)

export const scenery = {
  sunflowers: { name: 'Sunflowers', price: 50 },
  gnome: { name: 'Garden gnome', price: 75 },
  pumpkins: { name: 'Pumpkin patch', price: 100 },
  mushroom: { name: 'Mushroom house', price: 150 },
  picnic: { name: 'Picnic table', price: 150 },
  cherry: { name: 'Cherry tree', price: 200 },
  pond: { name: 'Duck pond', price: 250 },
  arch: { name: 'Flower arch', price: 300 },
  windmill: { name: 'Windmill', price: 400 },
  statue: { name: 'Lucky cat', price: 500 }
} as const satisfies Record<string, Offer>
export type Scenery = keyof typeof scenery
export const sceneryNames = Object.keys(scenery) as Scenery[]
export const isScenery = (item: string | null | undefined): item is Scenery => sceneryNames.some((one) => one === item)

type Doubled = 'lamp' | 'barrel'
type Outdoor = Exclude<Priced, Doubled>
export type Yard = `beside-${Outdoor}`
export const outdoors = pricedNames.filter((item): item is Outdoor => item !== 'lamp' && item !== 'barrel')
export const yardOf = <T extends Outdoor>(item: T) => `beside-${item}` as const
export const yardNames: Yard[] = outdoors.map((item) => yardOf(item))
export const spotOf = (item: Priced): Yard | Doubled => (item === 'lamp' || item === 'barrel' ? item : yardOf(item))

export type Good = Priced | Scenery
export const goodOf = (decor: string): Good | null => (isScenery(decor) ? decor : outdoors.find((item) => yardOf(item) === decor) ?? null)
export const goodsIn = (decor: Iterable<readonly [number, string]>) => [...new Set([...decor].map(([, name]) => goodOf(name)))].filter((item) => item !== null)
export const offers: Record<Good, Offer> = { ...goods, ...scenery }
export const goodNames = Object.keys(offers) as Good[]

export const burnRules = { gift: 50, answer: 5 }

export interface Wallet { burn: number; owned: Good[] }
