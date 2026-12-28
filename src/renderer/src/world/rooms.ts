import * as THREE from 'three'
import { mine } from '../state/town'
import { type Emblem, style } from './style'
import { Sculpt, type V2, blob, box, chip, drum, hoop, mix, random } from './style/shapes'
import type { Place } from './village'
import { Walk } from './walk'

const { palette: c, furniture: { barrel, lamp, pane, emblem: drawEmblem, tool: drawTool } } = style

const teal = '#139a8f'

export interface Thing { id: string; name: string; at: V2; half: V2; top: number; spot: V2 }
export interface Room { place: Place; root: THREE.Group; walk: Walk; wide: number; lamp: V2 | null; things: Thing[]; host: V2; start: V2 }

const q = Math.PI / 2
const deep = 8.4

const table = (s: Sculpt, w: number, d: number, h = 0.95) => {
  s.add('wood', '#dba05c', box(w, 0.17, d, 0.07), { p: [0, h - 0.17, 0] })
  for (const x of [-1, 1]) for (const z of [-1, 1]) s.add('wood', c.woodDark, box(0.18, h - 0.1, 0.18, 0.05), { p: [x * (w / 2 - 0.18), 0, z * (d / 2 - 0.16)] })
  s.add('wood', c.wood, box(w - 0.3, 0.14, 0.1, 0.04), { p: [0, 0.35, 0] })
}

const shelf = (s: Sculpt, seed = 3) => {
  const dice = random(seed)
  s.add('wood', c.woodDark, box(2.1, 2.6, 0.12, 0.05), { p: [0, 0, -0.28] })
  for (const k of [-1, 1]) s.add('wood', c.wood, box(0.18, 2.7, 0.7, 0.06), { p: [k * 1.05, 0, 0] })
  for (const y of [0.06, 0.88, 1.7, 2.58]) s.add('wood', '#dba05c', box(2.2, 0.14, 0.72, 0.05), { p: [0, y, 0] })
  for (const y of [0.2, 1.02, 1.84]) for (let x = -0.86; x < 0.84;) {
    const [w, h] = [0.13 + dice() * 0.1, 0.42 + dice() * 0.18]
    if (dice() > 0.1) s.add('cloth', ['#f0503f', '#ffb21e', '#2f9df4', '#20b978', '#9b5cf0', '#fff3d9'][Math.floor(dice() * 6)], box(w - 0.02, h, 0.42, 0.03), { p: [x + w / 2, y, 0.05], r: [0, 0, (dice() - 0.5) * 0.08] })
    x += w
  }
  s.within({ p: [0, 2.78, 0.05], r: [0.75, 0, 0], s: 0.75 }, () => drawEmblem(s, 'book'))
}

const bench = (s: Sculpt, color: string) => {
  table(s, 2.2, 0.95)
  s.within({ p: [-0.55, 0.97, 0], s: 0.62 }, () => drawEmblem(s, 'star'))
  s.within({ p: [0.45, 1.03, 0.1], r: [q, 0, 0.9], s: 0.75 }, () => drawTool(s, 'hammer', color))
  s.add('wood', c.wood, box(2.1, 0.9, 0.1, 0.05), { p: [0, 1.45, -0.42] })
  s.within({ p: [-0.65, 1.95, -0.3], s: 0.6 }, () => drawTool(s, 'brush', '#f0503f'))
  s.within({ p: [0, 1.95, -0.3], s: 0.6 }, () => drawTool(s, 'pencil', '#9b5cf0'))
  s.within({ p: [0.65, 1.8, -0.3], s: 0.6 }, () => drawTool(s, 'lens', '#20b978'))
}

const desk = (s: Sculpt) => {
  table(s, 2.1, 0.95)
  s.within({ p: [0, 0.95, -0.12], s: 0.95 }, () => drawEmblem(s, 'gear'))
  for (const [x, tone] of [[-0.75, '#f0503f'], [0.75, '#6cc02f']] as [number, string][]) {
    s.add('metal', '#9aa3ba', drum(0.17, 0.2, 0.12, 16), { p: [x, 0.94, 0.12] })
    s.add('metal', '#cfd6e4', drum(0.035, 0.035, 0.4, 8), { p: [x, 1, 0.12], r: [0.3, 0, 0] })
    s.add('skin', tone, blob(0.18, 0.18, 0.18), { p: [x, 1.43, 0.24] })
  }
}

const board = (s: Sculpt, emblem: Emblem) => {
  for (const k of [-1, 1]) s.add('wood', c.woodDark, box(0.15, 2.3, 0.15, 0.05), { p: [k * 0.95, 0, 0] })
  s.add('wood', c.wood, box(2.1, 1.45, 0.14, 0.06), { p: [0, 0.8, 0] })
  s.add('straw', '#e9b777', box(1.85, 1.2, 0.06, 0.03), { p: [0, 0.92, 0.07] })
  ;([['#fff8e6', -0.6, 1.5, 0.08], ['#ffe07a', -0.05, 1.62, -0.06], ['#cdeeff', 0.55, 1.5, 0.05], ['#d8f3b4', -0.35, 1.08, -0.05], ['#ffd0d0', 0.3, 1.1, 0.07]] as [string, number, number, number][]).forEach(([tone, x, y, r]) => {
    s.add('skin', tone, chip(0.44, 0.38, 0.03, 0.01), { p: [x, y, 0.12], r: [0, 0, r] })
    s.add('skin', '#f0503f', blob(0.08, 0.08, 0.06, 2, 8), { p: [x, y + 0.13, 0.15] })
  })
  s.within({ p: [0, 2.2, 0.05], s: 0.5 }, () => drawEmblem(s, emblem))
}

const clock = (s: Sculpt) => {
  s.add('wood', c.woodDark, box(0.95, 0.3, 0.6, 0.07))
  s.add('wood', c.wood, box(0.74, 1.7, 0.5, 0.07), { p: [0, 0.25, 0] })
  s.add('glow', c.glow, box(0.42, 0.95, 0.05, 0.03), { p: [0, 0.5, 0.25] })
  s.add('metal', c.gold, drum(0.03, 0.03, 0.6, 8), { p: [0, 0.75, 0.3] })
  s.add('metal', c.gold, blob(0.24, 0.24, 0.08), { p: [0, 0.72, 0.31] })
  s.add('wood', c.woodDark, box(1.05, 1, 0.62, 0.16), { p: [0, 1.85, 0] })
  s.add('plaster', '#fff8e6', drum(0.38, 0.38, 0.08, 28, 0.02), { p: [0, 2.35, 0.28], r: [q, 0, 0] })
  s.add('metal', c.gold, hoop(0.39, 0.05), { p: [0, 2.35, 0.34] })
  s.add('skin', c.ink, chip(0.045, 0.28, 0.03, 0.01), { p: [0, 2.46, 0.38] })
  s.add('skin', c.ink, chip(0.045, 0.22, 0.03, 0.01), { p: [0.08, 2.31, 0.38], r: [0, 0, 1.1] })
}

const bed = (s: Sculpt, color: string) => {
  s.add('wood', c.wood, box(1.5, 0.4, 2.3, 0.1), { p: [0, 0.08, 0] })
  s.add('wood', c.woodDark, box(1.65, 1.15, 0.18, 0.12), { p: [0, 0, -1.15] })
  s.add('wood', c.woodDark, box(1.65, 0.7, 0.18, 0.12), { p: [0, 0, 1.15] })
  s.add('plaster', '#ffffff', box(1.35, 0.26, 2.15, 0.12), { p: [0, 0.42, 0] })
  s.add('cloth', '#ffffff', blob(1, 0.36, 0.55, 2.6), { p: [0, 0.78, -0.75] })
  s.add('cloth', color, box(1.45, 0.3, 1.35, 0.13), { p: [0, 0.46, 0.35] })
  s.add('cloth', mix(color, '#ffffff', 0.5), box(1.48, 0.1, 0.3, 0.05), { p: [0, 0.72, -0.25] })
}

const sofa = (s: Sculpt, color: string) => {
  s.add('cloth', color, box(1.7, 0.5, 0.95, 0.15), { p: [0, 0.1, 0] })
  s.add('cloth', color, box(1.7, 1.05, 0.35, 0.15), { p: [0, 0.1, -0.4] })
  for (const k of [-1, 1]) s.add('cloth', mix(color, '#3a1630', 0.2), box(0.3, 0.8, 1, 0.13), { p: [k * 0.85, 0.05, 0] })
}

const meeting = (s: Sculpt) => {
  s.add('wood', '#dba05c', drum(1, 1, 0.18, 40, 0.07), { p: [0, 0.72, 0] })
  s.add('wood', c.woodDark, drum(0.28, 0.5, 0.75, 20))
  s.within({ p: [0, 0.92, 0], s: 0.55 }, () => drawEmblem(s, 'chat'))
}

const gallery = (s: Sculpt) => {
  for (const [x, y, w, h, sky, hill] of [[-0.78, 1.15, 1.05, 0.85, '#a8e0ff', '#8fd63f'], [0.62, 1.3, 1.3, 1.05, '#ffe08a', '#f0803f'], [-0.78, 2.2, 0.9, 0.62, '#ffd0e4', '#9b5cf0']] as [number, number, number, number, string, string][]) s.within({ p: [x, y, 0] }, () => {
    s.add('metal', c.gold, box(w + 0.18, h + 0.18, 0.12, 0.05), { p: [0, -0.09, 0] })
    s.add('skin', sky, box(w, h, 0.05, 0.02), { p: [0, 0, 0.06] })
    s.add('skin', hill, box(w, h * 0.34, 0.05, 0.02), { p: [0, 0, 0.08] })
    s.add('skin', '#fff3a8', blob(h * 0.26, h * 0.26, 0.06), { p: [w * 0.24, h * 0.7, 0.09] })
  })
  s.add('wood', c.wood, box(2.5, 0.42, 0.5, 0.07))
  s.add('cloth', '#ff7fb6', box(2.4, 0.14, 0.46, 0.05), { p: [0, 0.4, 0] })
}

const drawers = (s: Sculpt) => {
  s.add('wood', c.woodDark, box(2.3, 2.3, 0.7, 0.07))
  for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) s.within({ p: [(x - 1) * 0.73, 0.14 + y * 0.53, 0.33] }, () => {
    s.add('wood', '#dba05c', box(0.66, 0.46, 0.1, 0.04))
    s.add('skin', '#fff8e6', chip(0.3, 0.13, 0.03, 0.01), { p: [0, 0.32, 0.06] })
    s.add('metal', c.gold, blob(0.1, 0.1, 0.1, 2, 10), { p: [0, 0.14, 0.08] })
  })
  s.within({ p: [0, 2.32, 0], r: [-0.2, 0, 0] }, () => {
    s.add('wood', c.woodDark, box(1.14, 0.78, 0.1, 0.04))
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) s.add('skin', y === 2 ? '#20b978' : '#fff8e6', chip(0.31, 0.2, 0.04, 0.01), { p: [(x - 1) * 0.35, 0.16 + y * 0.23, 0.06] })
  })
}

const reading = (s: Sculpt) => {
  table(s, 3, 1.5)
  s.within({ p: [0, 1.02, 0], r: [-0.3, 0, 0], s: 1.15 }, () => drawEmblem(s, 'book'))
  ;['#f0503f', '#ffb21e', '#2f9df4'].forEach((tone, i) => s.add('cloth', tone, box(0.52, 0.13, 0.38, 0.04), { p: [-1.05, 0.95 + i * 0.13, 0], r: [0, i * 0.4, 0] }))
  s.add('metal', c.gold, drum(0.16, 0.2, 0.08, 16), { p: [1.1, 0.95, 0] })
  s.add('metal', c.gold, drum(0.03, 0.03, 0.5, 8), { p: [1.1, 1, 0] })
  s.add('glow', c.glow, drum(0.14, 0.28, 0.28, 18, 0.03), { p: [1.1, 1.42, 0] })
}

const shellOf = (s: Sculpt, color: string, wide: number) => {
  const dice = random(9)
  s.add('stone', c.stoneDark, box(wide + 0.9, 0.5, deep + 0.9, 0.16), { p: [0, -0.62, 0] })
  for (let i = 0; i < 12; i++) {
    const z = -deep / 2 + (deep / 12) * (i + 0.5)
    const split = (0.3 + dice() * 0.4) * wide
    for (const [x, w] of [[-wide / 2 + split / 2, split], [split / 2, wide - split]]) s.add('wood', '#e0a866', chip(w - 0.03, 0.16, deep / 12 - 0.03, 0.03), { p: [x, -0.08, z], vary: 0.16 })
  }
  for (const [p, r, long] of [[[0, 0, -deep / 2 - 0.12], 0, wide + 0.5], [[-wide / 2 - 0.12, 0, 0], q, deep + 0.4]] as [[number, number, number], number, number][]) s.within({ p, r: [0, r, 0] }, () => {
    s.add('plaster', c.plaster, box(long, 3.1, 0.24, 0.05))
    s.add('wood', color, box(long, 0.75, 0.3, 0.06))
    s.add('wood', c.wood, box(long + 0.06, 0.14, 0.38, 0.05), { p: [0, 0.72, 0] })
    s.add('wood', c.wood, box(long + 0.1, 0.24, 0.42, 0.08), { p: [0, 3, 0] })
    for (const x of [-long / 2 + 0.15, long / 2 - 0.15]) s.add('wood', c.wood, box(0.3, 3.1, 0.4, 0.07), { p: [x, 0, 0] })
  })
  s.add('cloth', '#b9713a', box(1.7, 0.07, 0.95, 0.03), { p: [0, 0.01, deep / 2 - 0.65] })
  s.add('cloth', c.gold, box(1.35, 0.03, 0.62, 0.01), { p: [0, 0.065, deep / 2 - 0.65] })
}

const rug = (s: Sculpt, x: number, z: number, r: number, color: string) => {
  for (const [k, tone, y] of [[1, color, 0.05], [0.82, '#fff3d9', 0.065], [0.68, mix(color, '#ffffff', 0.35), 0.08]] as [number, string, number][]) s.add('cloth', tone, drum(r * k, r * k, y, 44, 0.02), { p: [x, 0.01, z] })
}

type Spec = [id: string, name: string, x: number, z: number, turn: number, w: number, d: number, top: number, draw: (s: Sculpt) => void]

const specs: Record<string, (color: string) => Spec[]> = {
  home: (color) => [
    ['memory', 'Memory', -2.9, -3.65, 0, 2.3, 0.8, 3.3, (s) => shelf(s)],
    ['routines', 'Routines', -0.6, -3.7, 0, 1.1, 0.7, 3, clock],
    ['settings', 'Settings', 2.6, -3.5, 0, 2.2, 1, 2.4, desk],
    ['tasks', 'Tasks', -4.45, -0.9, q, 2.2, 0.5, 2.9, (s) => board(s, 'check')],
    ['skills', 'Skills', -4.1, 2.1, q, 2.3, 1, 2.6, (s) => bench(s, color)]
  ],
  mine: (color) => [
    ['memory', 'Study', -5.5, -3.65, 0, 2.3, 0.8, 3.3, (s) => shelf(s)],
    ['memory', 'Study', -3.1, -3.65, 0, 2.3, 0.8, 3.3, (s) => shelf(s, 8)],
    ['memory', 'Study', -6.55, -1.1, q, 2.3, 0.8, 3.3, (s) => shelf(s, 12)],
    ['agents', 'Agents', 0.7, -3.8, 0, 2.2, 0.5, 2.9, (s) => board(s, 'group')],
    ['skills', 'Skills', 3.2, -3.5, 0, 2.3, 1, 2.6, (s) => bench(s, color)],
    ['settings', 'Settings', 5.7, -3.5, 0, 2.2, 1, 2.4, desk],
    ['tasks', 'Tasks', -6.8, 1.9, q, 2.2, 0.5, 2.9, (s) => board(s, 'check')],
    ['channels', 'Channels', 2.6, 0.7, 0, 2, 2, 1.7, meeting]
  ],
  library: () => [
    ['files-text', 'Documents', -5.5, -3.65, 0, 2.3, 0.8, 3.3, (s) => shelf(s, 5)],
    ['files-text', 'Documents', -3.1, -3.65, 0, 2.3, 0.8, 3.3, (s) => shelf(s, 17)],
    ['files-picture', 'Pictures', 0.2, -3.85, 0, 2.6, 0.5, 3.2, gallery],
    ['files-table', 'Tables', 3.3, -3.65, 0, 2.3, 0.7, 3, drawers],
    ['files-text', 'Documents', 5.75, -3.65, 0, 2.3, 0.8, 3.3, (s) => shelf(s, 23)],
    ['files-text', 'Documents', -6.55, -1.1, q, 2.3, 0.8, 3.3, (s) => shelf(s, 31)],
    ['files-who', 'By agent', -6.8, 1.9, q, 2.2, 0.5, 2.9, (s) => board(s, 'group')],
    ['files-all', 'All files', 0.4, -0.5, 0, 3, 1.5, 1.9, reading]
  ]
}

export const buildRoom = (place: Place): Room => {
  const books = place.id === 'library'
  const color = books ? teal : place.owner?.color ?? mine.color
  const wide = place.owner ? 9.6 : 14
  const s = new Sculpt()
  shellOf(s, mix(color, '#ffffff', 0.2), wide)
  const walk = new Walk(-wide / 2, -deep / 2, wide / 2, deep / 2)
  const block = (x: number, z: number, hx: number, hz: number) => walk.box(x, z, hx + 0.32, hz + 0.32)
  const seen = new Set<string>()
  const things = specs[place.owner ? 'home' : books ? 'library' : 'mine'](color).map(([id, name, x, z, turn, w, d, top, draw]): Thing => {
    s.within({ p: [x, 0, z], r: [0, turn, 0] }, () => draw(s))
    const half: V2 = turn ? [d / 2, w / 2] : [w / 2, d / 2]
    block(x, z, ...half)
    const label = seen.has(id) ? '' : name
    seen.add(id)
    return { id, name: label, at: [x, z], half, top, spot: turn ? [x + d / 2 + 0.75, z] : [x, z + d / 2 + 0.75] }
  })
  const window_ = (x: number) => s.within({ p: [x, 1.35, -deep / 2 + 0.02], s: 1.25 }, () => pane(s, 0.72, 0.75, false))
  if (place.owner) {
    window_(0.75)
    rug(s, 0.5, 0.2, 1.75, color)
    s.within({ p: [3.75, 0, 0.9] }, () => bed(s, color))
    block(3.75, 0.9, 0.85, 1.25)
    s.within({ p: [4.35, 0, -3.6], s: 0.85 }, () => barrel(s))
    block(4.35, -3.6, 0.25, 0.25)
  } else if (books) {
    rug(s, 0.4, -0.3, 2.3, teal)
    for (const x of [-0.6, 1.4]) {
      s.add('wood', c.wood, drum(0.3, 0.24, 0.5, 18), { p: [x, 0, 0.8] })
      s.add('cloth', '#ffb21e', drum(0.32, 0.32, 0.12, 18), { p: [x, 0.48, 0.8] })
      walk.disc(x, 0.8, 0.4)
    }
    rug(s, 4.9, 1.1, 1.7, '#9b5cf0')
    s.within({ p: [6.1, 0, 1.1], r: [0, -q, 0] }, () => sofa(s, '#9b5cf0'))
    block(6.1, 1.1, 0.5, 1)
    s.within({ p: [6.2, 0, -0.6], s: 1.1 }, () => lamp(s))
    block(6.2, -0.6, 0.1, 0.1)
  } else {
    window_(-1.15)
    rug(s, -3.6, -0.2, 1.8, '#23b5b0')
    s.within({ p: [-3.5, 0, 1.15], r: [0, q * 2, 0] }, () => sofa(s, '#23b5b0'))
    block(-3.5, 1.15, 1, 0.5)
    s.within({ p: [-1.95, 0, 1.3], s: 1.1 }, () => lamp(s))
    block(-1.95, 1.3, 0.1, 0.1)
    rug(s, 2.6, 0.7, 2.1, color)
    for (let i = 0; i < 4; i++) {
      const [x, z] = [2.6 + Math.cos(i * q + 0.78) * 1.65, 0.7 + Math.sin(i * q + 0.78) * 1.65]
      s.add('wood', c.wood, drum(0.3, 0.24, 0.5, 18), { p: [x, 0, z] })
      s.add('cloth', ['#f0503f', '#ffb21e', '#20b978', '#9b5cf0'][i], drum(0.32, 0.32, 0.12, 18), { p: [x, 0.48, z] })
      walk.disc(x, z, 0.4)
    }
    s.within({ p: [5.95, 0, 0.9] }, () => bed(s, color))
    block(5.95, 0.9, 0.85, 1.25)
  }
  return { place, root: s.done(style.stuff), walk, wide, lamp: place.owner ? null : books ? [6.2, -0.6] : [-1.95, 1.3], things, host: [0.9, -0.1], start: [0.4, 2.3] }
}
