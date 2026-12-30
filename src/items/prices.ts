interface Offer { name: string; price: number }

export const houseDesign = {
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

export const decorations = {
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

export const channelStyles = {
  gate: { name: 'Garden gate', price: 0 }
} as const satisfies Record<string, Offer>
