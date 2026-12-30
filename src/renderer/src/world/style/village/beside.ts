import { houseDesign } from '../../../../../items/house-design'
import { type Yard, isPriced, outdoors, yardOf } from '../../../../../shared/shop'
import type { Sculpt, V3 } from '../shapes'
import type { Kind, Look, Plant } from '../types'
import { drawTool } from './props'
import { besideOf } from './tokens'

export const drawBeside = (s: Sculpt, look: Look) => {
  const item = besideOf(look)
  if (item === 'none') return
  if (isPriced(item)) houseDesign[item].draw(s, look.color)
  else drawTool(s, item, item === 'banner' && look.kind === 'coordinator' ? '#f0503f' : look.color)
}

const spots: Record<Kind, { p: V3; r: V3; s: number }> = {
  player: { p: [1.5, 0.55, 1.15], r: [0, 0.4, 0], s: 1.2 },
  coordinator: { p: [1.5, 0.55, 1.15], r: [0, 0.4, 0], s: 1.2 },
  frontend: { p: [1.42, 0.6, 1.05], r: [0.1, 0, -0.18], s: 1.35 },
  logo: { p: [1.2, 0.55, 0.95], r: [0.1, 0, -0.16], s: 1.25 },
  build: { p: [1.5, 0.55, 1.05], r: [0, 0.5, -0.12], s: 1.35 },
  research: { p: [1.52, 0.55, 1.12], r: [0, 0.4, -0.12], s: 1.2 }
}

export const standBeside = (s: Sculpt, look: Look) => {
  const { p: [x, y, z], r, s: size } = spots[look.kind]
  const item = besideOf(look)
  const put = isPriced(item) ? { p: [x + 0.1, 0, z + 0.1] as V3, s: houseDesign[item].beside }
    : item === 'banner' ? { p: [x, 0.875 * size, z] as V3, r: [0, r[1], 0] as V3, s: size }
      : { p: [x, y, z] as V3, r, s: size }
  s.within(put, () => drawBeside(s, look))
}

export const yard = Object.fromEntries(outdoors.map((item): [Yard, Plant] => {
  const { draw, town } = houseDesign[item]
  return [yardOf(item), { ...town, draw: (s) => draw(s, '#f0503f'), still: true }]
})) as Record<Yard, Plant>
