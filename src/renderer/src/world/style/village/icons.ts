import { type Sculpt, type V2, blob, box, chip, cut, drum, flameShape, poly, starShape, tube } from '../shapes'
import type { Emblem, StylePack } from '../types'
import { library } from './buildings'
import { decor } from './decor'
import { bin, bush, curb, drawEmblem, drawTool, tree } from './props'

const sun = (s: Sculpt, tone: string, ray: string, rays: number[]) => {
  for (const i of rays) {
    const a = (i / 10) * Math.PI * 2
    s.add('skin', ray, blob(0.24, 0.52, 0.24), { p: [Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0], r: [0, 0, a - Math.PI / 2] })
  }
  s.add('skin', tone, drum(0.84, 0.84, 0.44, 40, 0.16), { p: [0, 0, -0.22], r: [Math.PI / 2, 0, 0] })
}
const puffy = (s: Sculpt, tone: string) => {
  for (const [x, y, r] of [[-0.62, 0, 0.62], [0, 0.18, 0.92], [0.62, 0, 0.66]]) s.add('skin', tone, blob(r, r * 0.86, 0.6), { p: [x, y, 0] })
  s.add('skin', tone, box(1.5, 0.36, 0.5, 0.16), { p: [0, -0.32, 0] })
}
const flame = (s: Sculpt) => {
  const layers: [string, number, number, number][] = [['#ff5a1f', 1, 0, 0], ['#ffa21f', 0.68, -0.24, 0.16], ['#ffe98a', 0.38, -0.5, 0.3]]
  for (const [tone, size, y, z] of layers) s.add('skin', tone, cut('flame', flameShape, 0.3, 0.08), { p: [0, y, z], s: [size, size, 1] })
}
const crescent = poly([...Array.from({ length: 25 }, (_, i): V2 => {
  const a = ((50 + (i / 24) * 260) * Math.PI) / 180
  return [Math.cos(a), Math.sin(a)]
}), ...Array.from({ length: 17 }, (_, i): V2 => {
  const a = ((263 - ((i + 1) / 18) * 166) * Math.PI) / 180
  return [0.55 + Math.cos(a) * 0.772, Math.sin(a) * 0.772]
})])

const emblems: Emblem[] = ['chat', 'group', 'book', 'star', 'gear', 'house', 'alert', 'check']

export const icons: StylePack['icons'] = {
  ...Object.fromEntries(emblems.map((name) => [name, (s: Sculpt) => s.within({ r: [name === 'book' ? 0.75 : 0, 0, 0] }, () => drawEmblem(s, name))])),
  agent: (s) => {
    for (const k of [-1, 1]) s.add('metal', '#ffc928', drum(0.34, 0.34, 0.3, 24, 0.08), { p: [k * 0.82, 0.78, 0], r: [0, 0, k * -Math.PI / 2] })
    s.add('metal', '#ffc928', drum(0.09, 0.12, 0.42, 14), { p: [0, 1.5, 0] })
    s.add('skin', '#f0503f', blob(0.4, 0.4, 0.4), { p: [0, 2.02, 0] })
    s.add('plaster', '#2f9df4', box(1.8, 1.6, 1.2, 0.42))
    s.add('plaster', '#fffdf6', box(1.46, 1.06, 0.2, 0.09), { p: [0, 0.25, 0.54] })
    for (const k of [-1, 1]) s.add('skin', '#33241c', blob(0.27, 0.4, 0.14), { p: [k * 0.34, 0.9, 0.74] })
    s.add('skin', '#33241c', tube([[-0.24, 0.55, 0.75], [0, 0.44, 0.76], [0.24, 0.55, 0.75]], 0.055, 0.055, 12, 10))
  },
  channel: (s) => drawEmblem(s, 'group'),
  section: (s) => s.within({ r: [-0.1, -0.3, 0] }, () => {
    s.add('plaster', '#e59a1c', box(0.95, 0.5, 0.3, 0.1), { p: [-0.6, 1.35, -0.1] })
    s.add('plaster', '#e59a1c', box(2.2, 1.5, 0.3, 0.1), { p: [0, 0, -0.1] })
    s.add('plaster', '#fffdf6', box(1.9, 1.4, 0.14, 0.05), { p: [0, 0.22, 0.1] })
    s.add('plaster', '#ffc928', box(2.3, 1.3, 0.26, 0.12), { p: [0, 0, 0.3] })
  }),
  flame: (s) => flame(s),
  shop: (s) => s.within({ r: [0.16, -0.32, 0] }, () => {
    s.add('wood', '#c9803f', box(2.2, 0.8, 1, 0.08))
    s.add('plaster', '#fffdf6', box(2.4, 0.16, 1.2, 0.06), { p: [0, 0.8, 0] })
    for (const k of [-1, 1]) s.add('wood', '#8a4c26', box(0.14, 1.3, 0.14, 0.04), { p: [k * 1, 0.9, 0] })
    for (let i = 0; i < 5; i++) s.add('plaster', i % 2 ? '#fffdf6' : '#f0503f', box(0.52, 0.2, 1.5, 0.08), { p: [(i - 2) * 0.52, 2.05, 0.1], r: [0.35, 0, 0] })
    s.within({ p: [0, 1.36, 0.3], s: 0.42 }, () => flame(s))
  }),
  tree: (s) => tree(s),
  brush: (s) => s.within({ r: [0, 0, -0.75], s: [2, 1.15, 2] }, () => drawTool(s, 'brush', '#f0503f')),
  hammer: (s) => s.within({ r: [0, 0, -0.6], s: [1.35, 1, 1.35] }, () => drawTool(s, 'hammer', '#2f9df4')),
  road: (s) => s.within({ r: [0.75, 0.5, 0] }, () => {
    for (const [x, z] of [[-0.5, -0.36], [0.5, -0.36], [-1, 0], [0, 0], [1, 0], [-0.5, 0.36], [0.5, 0.36]]) s.within({ p: [x, 0, z], s: [0.98, 1, 1.55] }, () => curb(s))
  }),
  layout: (s) => s.within({ r: [0.42, 0.62, 0] }, () => {
    for (const [x, z, tone] of [[-0.6, -0.6, '#8fd63f'], [0.6, -0.6, '#7cc433'], [-0.6, 0.6, '#7cc433'], [0.6, 0.6, '#ffd45c']] as [number, number, string][]) s.within({ p: [x, 0, z] }, () => s.add('plaster', tone, box(1.12, 0.24, 1.12, 0.09)))
    s.within({ p: [-0.6, 0.24, -0.6], s: 0.95 }, () => drawEmblem(s, 'house'))
    s.within({ p: [0.6, 0.24, -0.6], s: 0.8 }, () => bush(s))
  }),
  library: (s) => library(s),
  page: (s) => s.within({ r: [-0.12, -0.3, 0] }, () => {
    s.add('plaster', '#fffdf6', box(1.5, 2, 0.16, 0.07))
    s.add('skin', '#2f9df4', chip(0.9, 0.2, 0.06, 0.02), { p: [-0.12, 1.65, 0.1] })
    for (const [y, w] of [[1.3, 1.14], [1, 1.14], [0.7, 1.14], [0.4, 0.7]]) s.add('skin', '#b99a72', chip(w, 0.12, 0.06, 0.02), { p: [(w - 1.14) / 2, y, 0.1] })
  }),
  picture: (s) => s.within({ r: [-0.12, -0.3, 0] }, () => {
    s.add('metal', '#ffc928', box(2.2, 1.75, 0.18, 0.08))
    s.add('skin', '#8fdcff', box(1.8, 1.35, 0.08, 0.03), { p: [0, 0.2, 0.08] })
    s.add('skin', '#6cc02f', box(1.8, 0.45, 0.08, 0.03), { p: [0, 0.2, 0.12] })
    s.add('skin', '#ffe45c', blob(0.42, 0.42, 0.1), { p: [0.45, 1.2, 0.14] })
    s.add('skin', '#f0503f', box(0.5, 0.42, 0.1, 0.04), { p: [-0.4, 0.5, 0.16] })
  }),
  table: (s) => s.within({ r: [-0.12, -0.3, 0] }, () => {
    s.add('plaster', '#fffdf6', box(2.1, 1.8, 0.16, 0.07))
    for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) s.add('skin', y === 3 ? '#20b978' : (x + y) % 2 ? '#d9f2c4' : '#bfe6d2', box(0.56, 0.34, 0.08, 0.03), { p: [(x - 1) * 0.63, 0.14 + y * 0.4, 0.08] })
  }),
  morning: (s) => {
    sun(s, '#ffd23d', '#ffb21e', [0, 1, 2, 3, 4, 5])
    s.add('leaf', '#8fd63f', box(3.1, 0.5, 1.1, 0.2), { p: [0, -0.72, 0.16] })
    s.add('leaf', '#6cc02f', blob(1.5, 0.7, 0.9), { p: [0.78, -0.42, 0.42] })
  },
  afternoon: (s) => sun(s, '#ffd23d', '#ffb21e', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
  evening: (s) => {
    sun(s, '#ff8a3c', '#ffb21e', [0, 1, 2, 3, 4, 5])
    s.within({ p: [-0.5, -0.62, 0.5], s: 1.05 }, () => puffy(s, '#c79bf0'))
    s.within({ p: [0.86, -0.72, 0.62], s: 0.72 }, () => puffy(s, '#ffc0d6'))
  },
  midnight: (s) => {
    s.within({ r: [0, 0, 0.42] }, () => s.add('skin', '#ffe58a', cut('moon', crescent, 0.26, 0.1)))
    s.add('skin', '#ffffff', cut('nightstar', starShape(0.42, 0.2), 0.16, 0.07), { p: [0.62, 0.34, 0.1] })
    s.add('skin', '#bcd4ff', cut('smallstar', starShape(0.24, 0.12), 0.12, 0.05), { p: [0.42, -0.42, 0.1] })
  },
  bin: bin,
  broom: (s) => s.within({ r: [0, 0, 0.6], s: [1.35, 1, 1.35] }, () => drawTool(s, 'brush', '#f3dcae')),
  ...Object.fromEntries(Object.entries(decor).map(([name, { draw }]) => [name, draw]))
}
