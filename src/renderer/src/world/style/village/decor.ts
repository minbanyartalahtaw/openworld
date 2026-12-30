import { decorations } from '../../../../../items/decorations'
import { type Placed, placeOf, sceneryNames } from '../../../../../shared/shop'
import type { Decor } from '../../../../../shared/town'
import type { Plant } from '../types'
import { barrel, bush, crate, flowers, lamp, pine, rock, stump, tree } from './props'
import { palette as c } from './tokens'

export const decor: Record<Decor, Plant> = {
  oak: { draw: (s) => tree(s, c.leaf, 1), fade: 2, reach: 2.4, solid: 0.3, size: 0.86 },
  lime: { draw: (s) => tree(s, '#8fce2e', 5), fade: 2, reach: 2.4, solid: 0.3, size: 0.86 },
  pine: { draw: (s) => pine(s), fade: 1.8, reach: 2.4, solid: 0.3, size: 0.95 },
  bush: { draw: (s) => bush(s), fade: 0.6, reach: 1, solid: 0.35, size: 1 },
  flower: { draw: (s) => flowers(s), fade: 0, reach: 0.6, solid: 0, size: 1 },
  rock: { draw: (s) => rock(s), fade: 0.6, reach: 1.1, solid: 0.4, size: 0.75 },
  stump: { draw: stump, fade: 0, reach: 0.7, solid: 0.3, size: 1 },
  lamp: { draw: lamp, fade: 0.5, reach: 1.8, solid: 0.1, size: 1, still: true },
  barrel: { draw: barrel, fade: 0.6, reach: 0.8, solid: 0.25, size: 1 },
  crate: { draw: crate, fade: 0.6, reach: 0.8, solid: 0.3, size: 0.95 },
  ...(Object.fromEntries(sceneryNames.map((item) => [placeOf(item), decorations[item]])) as Record<Placed, Plant>)
}
