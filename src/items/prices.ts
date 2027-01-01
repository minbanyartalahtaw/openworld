interface Offer { name: string; price: number }

export const agentDesigns = {
  gardener: { name: 'Gardener', price: 900, carries: 'Watering can' },
  baker: { name: 'Baker', price: 1200, carries: 'Rolling pin' },
  astronaut: { name: 'Astronaut', price: 1500, carries: 'Star flag' }
} as const satisfies Record<string, Offer & { carries: string }>

export const mainCharacters = {
  ranger: { name: 'Forest ranger', price: 1000, carries: 'Bow' },
  ninja: { name: 'Ninja', price: 1100, carries: 'Two swords' },
  inventor: { name: 'Inventor', price: 1150, carries: 'Big wrench' },
  pirate: { name: 'Pirate captain', price: 1250, carries: 'Curved sword' },
  knight: { name: 'Knight', price: 1300, carries: 'Sword and shield' },
  fox: { name: 'Fox kid', price: 1400, carries: 'Glowing staff' }
} as const satisfies Record<string, Offer & { carries: string }>

export const decorations = {
  sunflowers: { name: 'Sunflowers', price: 50 },
  flowers: { name: 'Flower cart', price: 50 },
  gnome: { name: 'Garden gnome', price: 75 },
  mailbox: { name: 'Mailbox', price: 75 },
  pumpkins: { name: 'Pumpkin patch', price: 100 },
  crates: { name: 'Fruit crates', price: 100 },
  mushroom: { name: 'Mushroom house', price: 150 },
  picnic: { name: 'Picnic table', price: 150 },
  pine: { name: 'Star pine', price: 150 },
  cherry: { name: 'Cherry tree', price: 200 },
  bench: { name: 'Cat bench', price: 200 },
  campfire: { name: 'Campfire', price: 200 },
  pond: { name: 'Duck pond', price: 250 },
  snowman: { name: 'Snowman', price: 250 },
  arch: { name: 'Flower arch', price: 300 },
  well: { name: 'Wishing well', price: 300 },
  windmill: { name: 'Windmill', price: 400 },
  statue: { name: 'Lucky cat', price: 500 },
  fountain: { name: 'Fountain', price: 500 }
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
