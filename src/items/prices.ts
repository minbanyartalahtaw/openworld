interface Offer { name: string; price: number }

export const agentDesigns = {
  gardener: { name: 'Gardener', price: 1800, carries: 'Watering can' },
  baker: { name: 'Baker', price: 2400, carries: 'Rolling pin' },
  astronaut: { name: 'Astronaut', price: 3000, carries: 'Star flag' }
} as const satisfies Record<string, Offer & { carries: string }>

export const mainCharacters = {
  ranger: { name: 'Forest ranger', price: 3000, carries: 'Bow' },
  inventor: { name: 'Inventor', price: 3200, carries: 'Big wrench' },
  knight: { name: 'Knight', price: 3500, carries: 'Sword and shield' },
  fox: { name: 'Fox kid', price: 3700, carries: 'Glowing staff' },
  pirate: { name: 'Pirate captain', price: 4000, carries: 'Curved sword' },
  ninja: { name: 'Ninja', price: 4200, carries: 'Two swords' }
} as const satisfies Record<string, Offer & { carries: string }>

export const decorations = {
  sunflowers: { name: 'Sunflowers', price: 100 },
  flowers: { name: 'Flower cart', price: 100 },
  gnome: { name: 'Garden gnome', price: 150 },
  mailbox: { name: 'Mailbox', price: 150 },
  pumpkins: { name: 'Pumpkin patch', price: 200 },
  crates: { name: 'Fruit crates', price: 200 },
  mushroom: { name: 'Mushroom house', price: 300 },
  picnic: { name: 'Picnic table', price: 300 },
  pine: { name: 'Star pine', price: 300 },
  cherry: { name: 'Cherry tree', price: 400 },
  bench: { name: 'Cat bench', price: 400 },
  campfire: { name: 'Campfire', price: 400 },
  pond: { name: 'Duck pond', price: 500 },
  snowman: { name: 'Snowman', price: 500 },
  arch: { name: 'Flower arch', price: 600 },
  well: { name: 'Wishing well', price: 600 },
  windmill: { name: 'Windmill', price: 800 },
  statue: { name: 'Lucky cat', price: 1000 },
  fountain: { name: 'Fountain', price: 1000 }
} as const satisfies Record<string, Offer>

export const streetStyles = {
  stepping: { name: 'Stepping stones', price: 150 },
  leaves: { name: 'Autumn leaves', price: 150 },
  petals: { name: 'Petal path', price: 225 },
  herringbone: { name: 'Herringbone', price: 300 },
  checker: { name: 'Chess board', price: 300 },
  candy: { name: 'Candy stripes', price: 450 },
  ocean: { name: 'Ocean tiles', price: 450 },
  rainbow: { name: 'Rainbow', price: 600 },
  starry: { name: 'Starry night', price: 750 },
  golden: { name: 'Golden bricks', price: 750 }
} as const satisfies Record<string, Offer>

export const channelStyles = {
  gate: { name: 'Garden gate', price: 0 }
} as const satisfies Record<string, Offer>
