import type { AgentDesign, ChannelStyle, HeroDesign, Scenery, StreetStyle } from '../../../../../shared/shop'
import type { Pavement } from '../paint'
import { type Sculpt, type V3, blob, capeShape, cut, inside, mix, shellShape, tube } from '../shapes'
import type { Draw, Meeting, Plant, Tinted } from '../types'
import type { Hold } from './dress'
import type { Mouth } from './face'
import { palette as c } from './tokens'

export type { Pen } from '../paint'
export { daub, pick, slab, slabs, spread, star } from '../paint'
export type { Sculpt, V2, V3 } from '../shapes'
export { onFace } from './face'
export { archShape, blob, box, chip, curvy, cut, drum, drape, fall, flameShape, hoop, lock, mix, poly, puff, starShape, tube, turn } from '../shapes'
export { barrel, bloom, bush, crate, drawEmblem, flowers, lamp, pine, rock, stump, tree } from './props'
export { palette } from './tokens'
export { chimney, door, gable, pane, plinth, shell, spire, tower } from './walls'

export type AgentDesigns = Record<AgentDesign, { skin: string; hair: string; wide: number; tall: number; roof: number; head: Tinted; body: Tinted; tool: Tinted; hold?: Hold; house: Tinted }>
export type MainCharacters = Record<HeroDesign, { color: string; skin: string; hair: string; legs: string; boot: string; glove?: string; eyes?: string; mouth?: Mouth; hooded?: boolean; wide: number; tall: number; head: Tinted; body: Tinted; tool: Tinted; left?: Draw; hold?: Hold }>
export type Decorations = Record<Scenery, Plant>
export type StreetStyles = Record<StreetStyle, Pavement>
export type ChannelStyles = Record<ChannelStyle, Meeting>

export const lying: V3 = [Math.PI / 2, 0, 0]
export const petals = ['#ff7f8e', '#ffd23d', '#ffffff', '#b98aff', '#ff9a4d']
export const ring = (count: number, r: number, place: (x: number, z: number, angle: number, i: number) => void) => {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2
    place(Math.sin(a) * r, Math.cos(a) * r, a, i)
  }
}
export const eyes = (s: Sculpt, wide: number, y: number, z: number, size: number) => {
  for (const k of [-1, 1]) s.add('skin', c.ink, blob(size, size * 1.2, size, 2, 10), { p: [k * wide, y, z] })
}

const rim: V3[] = [[-0.45, -0.38, 0.2], [-0.53, -0.1, 0.24], [-0.49, 0.2, 0.27], [-0.3, 0.37, 0.35], [0, 0.42, 0.4], [0.3, 0.37, 0.35], [0.49, 0.2, 0.27], [0.53, -0.1, 0.24], [0.45, -0.38, 0.2]]
export const hood = (s: Sculpt, kind: 'cloth' | 'metal', tone: string, open = 1) => {
  const shell = shellShape(open, 0.74)
  s.add(kind, tone, shell, { p: [0, 0.03, -0.03], s: [0.585, 0.56, 0.545] })
  s.add(kind, tone, shellShape(0, 0.27), { p: [0, 0.03, -0.03], s: [0.59, 0.565, 0.55] })
  s.add(kind, mix(tone, '#000000', 0.3), inside(shell), { p: [0, 0.03, -0.03], s: [0.55, 0.53, 0.51] })
  s.add(kind, tone, tube(rim.map(([x, y, z]): V3 => [x * 0.95, y, z - 0.1]), 0.085, 0.085, 12, 34))
}
export const hoodEdge = (s: Sculpt, kind: 'cloth' | 'metal', tone: string, thick = 0.05) =>
  s.add(kind, tone, tube(rim, thick, thick, 12, 30))
export const cape = (s: Sculpt, tone: string, wide = 1.15) => s.add('cloth', tone, cut(`cape ${wide}`, capeShape(wide), 0.04, 0.03), { p: [0, 0.66, -0.31], r: [0.22, 0, 0] })

export const duck = (s: Sculpt) => {
  s.add('skin', '#ffd23d', blob(0.3, 0.19, 0.38, 2.1), { p: [0, 0.07, 0] })
  s.add('skin', '#ffd23d', blob(0.1, 0.12, 0.14, 2, 10), { p: [0, 0.16, -0.19], r: [-0.5, 0, 0] })
  s.add('skin', '#ffd23d', blob(0.22, 0.21, 0.21), { p: [0, 0.26, 0.11] })
  s.add('skin', '#ff8a2a', blob(0.12, 0.05, 0.12, 2.4, 10), { p: [0, 0.24, 0.23] })
  for (const k of [-1, 1]) s.add('skin', '#ffbe1f', blob(0.06, 0.11, 0.22, 2, 10), { p: [k * 0.14, 0.11, -0.02] })
  eyes(s, 0.065, 0.3, 0.2, 0.04)
}
