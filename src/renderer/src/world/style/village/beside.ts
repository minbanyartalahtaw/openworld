import { type Priced, type Yard, isPriced } from '../../../../../shared/shop'
import { type Sculpt, type V3, archShape, blob, box, chip, cut, drum, hoop, mix, puff, starShape, tube, turn } from '../shapes'
import type { Kind, Look, Plant } from '../types'
import { barrel, bloom, drawTool, lamp, pine } from './props'
import { besideOf, palette as c } from './tokens'

const pi = Math.PI
export const lying: V3 = [pi / 2, 0, 0]
const snow = '#f3f8ff'
export const petals = ['#ff7f8e', '#ffd23d', '#ffffff', '#b98aff', '#ff9a4d']
export const ring = (count: number, r: number, place: (x: number, z: number, angle: number, i: number) => void) => {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * pi * 2
    place(Math.sin(a) * r, Math.cos(a) * r, a, i)
  }
}
export const eyes = (s: Sculpt, wide: number, y: number, z: number, size: number) => {
  for (const k of [-1, 1]) s.add('skin', c.ink, blob(size, size * 1.2, size, 2, 10), { p: [k * wide, y, z] })
}

const flowers = (s: Sculpt, color: string) => {
  s.add('wood', color, box(0.86, 0.36, 0.58, 0.06, 1.22), { p: [0.04, 0.3, 0] })
  for (const k of [-1, 1]) {
    s.add('wood', '#f0c283', box(1.16, 0.08, 0.09, 0.03), { p: [0.04, 0.62, k * 0.35] })
    s.add('wood', '#f0c283', box(0.09, 0.08, 0.76, 0.03), { p: [0.04 + k * 0.54, 0.62, 0] })
    s.add('wood', c.woodDark, tube([[-0.62, 0.22, k * 0.12], [0, 0.3, k * 0.26], [0.7, 0.5, k * 0.3], [0.98, 0.54, k * 0.3]], 0.04, 0.045, 8, 10))
    s.add('cloth', c.gold, chip(0.2, 0.11, 0.11, 0.05), { p: [0.94, 0.54, k * 0.3] })
    s.add('wood', c.woodDark, box(0.09, 0.36, 0.09, 0.03), { p: [0.42, 0, k * 0.24] })
  }
  s.within({ p: [-0.62, 0.24, 0] }, () => {
    s.add('wood', c.woodDark, hoop(0.2, 0.045))
    for (let i = 0; i < 3; i++) s.add('wood', '#f0c283', chip(0.36, 0.05, 0.05, 0.02), { r: [0, 0, (i * pi) / 3] })
    s.add('metal', c.gold, blob(0.13, 0.13, 0.2, 2, 10))
  })
  s.add('leaf', '#5eb534', blob(1.02, 0.34, 0.66, 2.6), { p: [0.04, 0.68, 0] })
  const spots: V3[] = [[-0.3, 0.84, 0.18], [0.04, 0.92, 0.22], [0.38, 0.84, 0.16], [-0.16, 0.96, -0.12], [0.24, 0.98, -0.08], [-0.4, 0.8, -0.14], [0.46, 0.8, -0.18]]
  spots.forEach((p, i) => s.within({ p, r: [0.35, i, 0], s: 1.45 }, () => bloom(s, petals[i % petals.length])))
}

const crateOf = (s: Sculpt, w: number, tone: string) => {
  s.add('wood', c.woodDark, box(w - 0.08, 0.3, w - 0.08, 0.03))
  for (const y of [0.02, 0.22]) for (const k of [-1, 1]) {
    s.add('wood', tone, box(w, 0.16, 0.07, 0.03), { p: [0, y, (k * w) / 2], vary: 0.12 })
    s.add('wood', tone, box(0.07, 0.16, w, 0.03), { p: [(k * w) / 2, y, 0], vary: 0.12 })
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) s.add('wood', c.wood, box(0.11, 0.44, 0.11, 0.03), { p: [(x * w) / 2, 0, (z * w) / 2] })
}
const apple = (s: Sculpt, tone: string, p: V3, tilt = 0) => s.within({ p, r: [0.2, tilt, tilt * 0.4] }, () => {
  s.add('skin', tone, turn([[0, 0.02], [0.07, 0], [0.135, 0.09], [0.13, 0.18], [0.06, 0.23], [0, 0.19]], 14, true))
  s.add('wood', c.woodDark, drum(0.012, 0.016, 0.09, 6, 0.004), { p: [0, 0.19, 0], r: [0, 0, -0.25] })
  s.add('leaf', c.leaf, blob(0.11, 0.03, 0.06, 2, 8), { p: [0.06, 0.26, 0], r: [0, 0, 0.35] })
})
const crates = (s: Sculpt) => {
  s.within({ r: [0, 0.12, 0] }, () => crateOf(s, 0.8, '#e2ab68'))
  const pile = (tones: string[], y: number, r: number) => {
    ring(6, r, (x, z, a, i) => apple(s, tones[i % tones.length], [x, y, z], a))
    apple(s, tones[0], [0, y + 0.13, 0], 0.5)
  }
  s.within({ p: [0.14, 0, 0.14] }, () => pile(['#f0503f', '#ff6a4d'], 0.32, 0.17))
  s.within({ p: [-0.12, 0.44, -0.12], r: [0, 0.55, 0], s: 0.86 }, () => {
    crateOf(s, 0.62, '#f0c283')
    pile(['#ffa62b', '#ffc02e'], 0.32, 0.16)
  })
  apple(s, '#7bd633', [0.62, 0, 0.34], 1.2)
  apple(s, '#f0503f', [0.3, 0, 0.66], -0.8)
}

const bench = (s: Sculpt, color: string) => {
  for (const k of [-1, 1]) {
    s.add('metal', '#6b6f86', tube([[k * 0.56, 0, -0.26], [k * 0.56, 0.36, -0.2], [k * 0.56, 0.98, -0.34]], 0.05, 0.045, 8, 10))
    s.add('metal', '#6b6f86', tube([[k * 0.62, 0, 0.3], [k * 0.62, 0.4, 0.27], [k * 0.62, 0.66, 0.24], [k * 0.62, 0.7, 0], [k * 0.62, 0.68, -0.26]], 0.05, 0.04, 8, 20))
    s.add('metal', c.gold, blob(0.12, 0.12, 0.12, 2, 10), { p: [k * 0.56, 1, -0.35] })
  }
  for (const z of [-0.16, 0.02, 0.2]) s.add('wood', '#dba05c', box(1.36, 0.08, 0.16, 0.03), { p: [0, 0.42, z], vary: 0.12 })
  for (const y of [0.62, 0.83]) s.add('wood', '#c98a4b', box(1.36, 0.17, 0.07, 0.03), { p: [0, y, -0.2 - (y - 0.62) * 0.3], r: [-0.18, 0, 0] })
  s.add('cloth', color, blob(1.08, 0.15, 0.56, 3.4), { p: [0, 0.53, 0.04] })
}

const cat = (s: Sculpt) => {
  const [fur, patch] = ['#fffaf0', '#f58a2e']
  s.add('skin', fur, blob(0.6, 0.32, 0.42, 2.2), { p: [0.04, 0.14, -0.02] })
  s.add('skin', patch, blob(0.26, 0.2, 0.3, 2.2), { p: [0.17, 0.225, 0.02], r: [0.15, 0, -0.25] })
  s.add('skin', patch, blob(0.17, 0.14, 0.2, 2.2), { p: [-0.05, 0.25, -0.06] })
  s.add('skin', patch, tube([[0.3, 0.08, 0], [0.34, 0.08, 0.17], [0.12, 0.08, 0.25], [-0.04, 0.07, 0.26]], 0.06, 0.05, 10, 14))
  s.add('skin', fur, blob(0.13, 0.11, 0.11, 2, 10), { p: [-0.05, 0.07, 0.26] })
  s.within({ p: [-0.26, 0.18, 0.1], r: [0.12, -0.25, 0.1] }, () => {
    s.add('skin', fur, blob(0.32, 0.28, 0.28, 2.2))
    s.add('skin', patch, blob(0.17, 0.16, 0.2, 2.2), { p: [0.085, 0.07, 0.03] })
    s.add('skin', fur, blob(0.17, 0.11, 0.1, 2, 12), { p: [0, -0.05, 0.11] })
    s.add('skin', '#ff7f8e', blob(0.045, 0.03, 0.03, 2, 8), { p: [0, -0.015, 0.16] })
    for (const k of [-1, 1]) {
      s.add('skin', k > 0 ? patch : fur, turn([[0.075, 0], [0.045, 0.08], [0, 0.14]], 10), { p: [k * 0.1, 0.09, 0], r: [0, 0, -k * 0.25] })
      s.add('skin', '#ffb3a8', blob(0.06, 0.08, 0.03, 2, 8), { p: [k * 0.105, 0.135, 0.045], r: [0, 0, -k * 0.25] })
      s.add('skin', c.ink, hoop(0.032, 0.009, pi), { p: [k * 0.075, 0.03, 0.135], r: [0, k * 0.4, pi] })
    }
  })
}
const catbench = (s: Sculpt, color: string) => {
  bench(s, color)
  s.within({ p: [0.03, 0.57, 0.02], s: 1.4 }, () => cat(s))
}

const mailbox = (s: Sculpt, color: string) => {
  s.add('leaf', c.leaf, blob(0.74, 0.16, 0.6, 2.4, 14), { p: [0, 0.04, 0] })
  s.add('wood', c.wood, box(0.16, 0.86, 0.16, 0.04))
  s.add('wood', c.woodDark, box(0.42, 0.1, 0.62, 0.04), { p: [0, 0.8, 0] })
  s.within({ p: [0, 0.89, 0] }, () => {
    s.add('roof', color, cut('mailbody', archShape(0.5, 0.52), 0.72, 0.03))
    s.add('metal', '#fff6e0', cut('maildoor', archShape(0.4, 0.44), 0.03, 0.015), { p: [0, 0.03, 0.4] })
    s.add('metal', c.gold, blob(0.08, 0.08, 0.08, 2, 10), { p: [0, 0.35, 0.45] })
    s.add('plaster', c.white, chip(0.32, 0.2, 0.03, 0.01), { p: [0.02, 0.16, 0.47], r: [-0.12, 0, 0.12] })
    s.add('skin', '#f0503f', cut('seal', starShape(0.055, 0.03), 0.012, 0.006), { p: [0.02, 0.16, 0.495], r: [-0.12, 0, 0] })
    s.add('metal', c.gold, box(0.05, 0.42, 0.06, 0.02), { p: [0.3, 0.2, 0.1] })
    s.add('metal', '#f0503f', box(0.05, 0.16, 0.24, 0.03), { p: [0.3, 0.5, 0] })
  })
  s.within({ p: [-0.04, 1.42, 0.04], r: [0, 0.5, 0] }, () => {
    s.add('skin', '#4cb4ff', blob(0.3, 0.28, 0.36, 2.1), { p: [0, 0.14, 0] })
    s.add('skin', '#4cb4ff', blob(0.25, 0.24, 0.24), { p: [0, 0.31, 0.09] })
    s.add('skin', '#fff3d9', blob(0.2, 0.2, 0.12), { p: [0, 0.14, 0.14] })
    s.add('skin', '#2f86dd', chip(0.13, 0.04, 0.24, 0.02), { p: [0, 0.19, -0.24], r: [0.5, 0, 0] })
    for (const k of [-1, 1]) s.add('skin', '#2f86dd', blob(0.07, 0.17, 0.25, 2, 12), { p: [k * 0.15, 0.15, -0.02], r: [0.35, 0, 0] })
    s.add('skin', '#ff9a2e', turn([[0.045, 0], [0, 0.12]], 10), { p: [0, 0.3, 0.19], r: lying })
    eyes(s, 0.07, 0.35, 0.19, 0.045)
  })
  s.within({ p: [0.24, 0, 0.2], s: 1.2 }, () => bloom(s, '#ffd23d', 0.2))
  s.within({ p: [-0.22, 0, 0.24], s: 1.1 }, () => bloom(s, '#ff7f8e', 0.14))
}

const snowman = (s: Sculpt, color: string) => {
  s.add('plaster', snow, blob(1.24, 0.16, 1.1, 2.4), { p: [0, 0.03, 0] })
  s.add('plaster', snow, blob(0.92, 0.82, 0.88, 2.2), { p: [0, 0.42, 0] })
  s.add('plaster', snow, blob(0.7, 0.66, 0.68, 2.1), { p: [0, 1.02, 0] })
  s.add('cloth', color, hoop(0.25, 0.085), { p: [0, 0.8, 0], r: lying })
  s.add('cloth', color, chip(0.17, 0.42, 0.07, 0.03), { p: [0.17, 0.62, 0.38], r: [-0.12, 0.2, 0.12] })
  s.add('cloth', c.white, chip(0.175, 0.06, 0.075, 0.02), { p: [0.19, 0.5, 0.4], r: [-0.12, 0.2, 0.12] })
  for (const y of [0.3, 0.5]) s.add('skin', c.ink, blob(0.09, 0.09, 0.06, 2, 10), { p: [0, y, 0.43] })
  eyes(s, 0.12, 1.12, 0.31, 0.08)
  s.add('skin', '#ff8a2a', turn([[0.065, 0], [0.04, 0.16], [0, 0.32]], 12), { p: [0, 1.02, 0.3], r: [pi / 2 + 0.08, 0, 0] })
  s.add('skin', c.ink, tube([[-0.12, 0.92, 0.315], [0, 0.88, 0.335], [0.12, 0.92, 0.315]], 0.018, 0.018, 8, 8))
  for (const k of [-1, 1]) {
    s.add('skin', '#ffb3a8', blob(0.12, 0.08, 0.04, 2, 10), { p: [k * 0.22, 0.98, 0.27], r: [0, k * 0.6, 0] })
    s.add('wood', c.woodDark, tube([[k * 0.38, 0.55, 0], [k * 0.6, 0.72, 0.06], [k * 0.72, 0.94, 0.08]], 0.035, 0.025, 8, 8))
    s.add('wood', c.woodDark, tube([[k * 0.62, 0.75, 0.06], [k * 0.75, 0.78, 0.12]], 0.022, 0.016, 6, 4))
  }
  s.within({ p: [0.03, 1.3, -0.02], r: [-0.08, 0, -0.14] }, () => {
    s.add('cloth', '#4a3b5c', drum(0.36, 0.36, 0.06, 24, 0.02))
    s.add('cloth', '#4a3b5c', drum(0.26, 0.23, 0.36, 22, 0.04), { p: [0, 0.03, 0] })
    s.add('cloth', color, drum(0.243, 0.24, 0.1, 22, 0.01), { p: [0, 0.06, 0] })
    bloom(s, '#ffd23d', 0.12, [0.14, 0, 0.2])
  })
}

const campfire = (s: Sculpt) => {
  s.add('stone', '#6d5a55', drum(0.6, 0.66, 0.06, 22, 0.02))
  ring(9, 0.66, (x, z, a) => s.add('stone', c.stone, blob(0.42, 0.32, 0.32, 3, 14), { p: [x, 0.12, z], r: [0, a, 0], vary: 0.2 }))
  ring(5, 0.4, (x, z, a) => s.within({ p: [x, 0.1, z], r: [0, a, 0] }, () => s.within({ r: [-0.92, 0, 0] }, () => {
    s.add('wood', c.woodDark, drum(0.085, 0.095, 0.72, 12))
    s.add('wood', '#f3cd92', drum(0.065, 0.065, 0.02, 12, 0.005), { p: [0, -0.012, 0] })
  })))
  s.add('glow', '#ff7a1f', blob(0.6, 0.2, 0.6, 2, 14), { p: [0, 0.12, 0] })
  const flame = turn([[0, 0], [0.24, 0.1], [0.29, 0.32], [0.16, 0.66], [0.05, 0.9], [0, 1.02]], 16, true)
  s.add('skin', '#f2481f', flame, { p: [0, 0.2, 0], r: [0, 0, 0.05], s: 1.12 })
  s.add('glow', '#ff5f0a', flame, { p: [-0.2, 0.2, 0.06], r: [0, 0, 0.2], s: 0.66 })
  s.add('glow', '#ff6a10', flame, { p: [0.17, 0.2, 0.12], r: [0, 0, -0.16], s: 0.74 })
  s.add('glow', '#fff0a0', flame, { p: [0.02, 0.2, 0.22], s: 0.62 })
  for (const [x, y, z] of [[0.28, 1.12, 0], [-0.22, 1.24, 0.08], [0.1, 1.46, -0.05]]) s.add('glow', '#ffd23d', blob(0.07, 0.09, 0.07, 2, 8), { p: [x, y, z] })
}

const starpine = (s: Sculpt, color: string) => {
  s.add('wood', c.wood, drum(0.42, 0.32, 0.4, 18, 0.05))
  for (const y of [0.09, 0.3]) s.add('metal', c.gold, hoop(0.345 + y * 0.2, 0.026), { p: [0, y, 0], r: lying })
  s.within({ p: [0, 0.18, 0], s: 0.7 }, () => pine(s))
  const tones = ['#ff5a5f', '#ffd23d', '#4cc3ff', '#ff8fd0']
  const wire: V3[] = [[0.7, 0.62, 5], [0.55, 1.06, 5], [0.38, 1.5, 4]]
  wire.forEach(([r, y, count], tier) => ring(count, r, (x, z, _, i) => {
    const turned = tier * 0.6
    const p: V3 = [x * Math.cos(turned) + z * Math.sin(turned), y, z * Math.cos(turned) - x * Math.sin(turned)]
    s.add('metal', tones[(i + tier) % tones.length], blob(0.15, 0.15, 0.15, 2, 12), { p })
    s.add('metal', c.gold, drum(0.03, 0.03, 0.05, 8, 0.01), { p: [p[0], y + 0.06, p[2]] })
  }))
  s.add('metal', c.gold, cut('treetop', starShape(0.24, 0.12), 0.07, 0.03), { p: [0, 2.2, 0] })
  s.within({ p: [0.5, 0, 0.42], r: [0, 0.4, 0] }, () => {
    s.add('cloth', color, box(0.36, 0.28, 0.36, 0.04))
    for (const turned of [0, pi / 2]) s.add('cloth', '#fff6e0', box(0.09, 0.3, 0.38, 0.015), { r: [0, turned, 0] })
    for (const k of [-1, 1]) s.add('cloth', '#fff6e0', blob(0.18, 0.1, 0.1, 2, 10), { p: [k * 0.09, 0.34, 0], r: [0, 0, k * 0.5] })
  })
}

export const duck = (s: Sculpt) => {
  s.add('skin', '#ffd23d', blob(0.3, 0.19, 0.38, 2.1), { p: [0, 0.07, 0] })
  s.add('skin', '#ffd23d', blob(0.1, 0.12, 0.14, 2, 10), { p: [0, 0.16, -0.19], r: [-0.5, 0, 0] })
  s.add('skin', '#ffd23d', blob(0.22, 0.21, 0.21), { p: [0, 0.26, 0.11] })
  s.add('skin', '#ff8a2a', blob(0.12, 0.05, 0.12, 2.4, 10), { p: [0, 0.24, 0.23] })
  for (const k of [-1, 1]) s.add('skin', '#ffbe1f', blob(0.06, 0.11, 0.22, 2, 10), { p: [k * 0.14, 0.11, -0.02] })
  eyes(s, 0.065, 0.3, 0.2, 0.04)
}
const fountain = (s: Sculpt, color: string) => {
  s.add('stone', c.stoneDark, drum(0.86, 0.92, 0.12, 28, 0.03))
  s.add('stone', c.stone, turn([[0.66, 0.08], [0.8, 0.12], [0.8, 0.38], [0.88, 0.4], [0.88, 0.48], [0.7, 0.48], [0.69, 0.16]], 28))
  ring(8, 0.8, (x, z, a) => s.add('roof', color, chip(0.26, 0.17, 0.05, 0.03), { p: [x, 0.25, z], r: [0, a, 0] }))
  s.add('skin', c.water, drum(0.71, 0.71, 0.32, 28, 0.01), { p: [0, 0.08, 0] })
  for (const r of [0.34, 0.5]) s.add('skin', '#c9f3ff', hoop(r, 0.012), { p: [0, 0.405, 0], r: lying })
  s.add('stone', '#e6e1d8', turn([[0.2, 0], [0.13, 0.12], [0.1, 0.36], [0.16, 0.5], [0, 0.5]], 18, true), { p: [0, 0.4, 0] })
  s.add('stone', '#e6e1d8', turn([[0.1, 0], [0.3, 0.08], [0.42, 0.2], [0.38, 0.21], [0.3, 0.14], [0, 0.12]], 24), { p: [0, 0.84, 0] })
  s.add('skin', c.water, drum(0.37, 0.34, 0.06, 24, 0.01), { p: [0, 0.96, 0] })
  s.add('metal', c.gold, blob(0.17, 0.2, 0.17), { p: [0, 1.07, 0] })
  ring(6, 1, (x, z) => s.add('skin', '#a6e8ff', tube([[x * 0.36, 1.02, z * 0.36], [x * 0.47, 0.98, z * 0.47], [x * 0.52, 0.72, z * 0.52], [x * 0.54, 0.4, z * 0.54]], 0.035, 0.045, 8, 10)))
  ring(5, 1, (x, z) => s.add('skin', '#a6e8ff', tube([[0, 1.14, 0], [x * 0.09, 1.36, z * 0.09], [x * 0.2, 1.3, z * 0.2], [x * 0.25, 1.02, z * 0.25]], 0.03, 0.03, 8, 10)))
  s.within({ p: [0.3, 0.41, 0.54], r: [0, 0.9, 0], s: 0.88 }, () => duck(s))
}

const well = (s: Sculpt, color: string) => {
  for (const [row, y] of [0.13, 0.35, 0.56].entries()) ring(10, 0.62, (_x, _z, a) => {
    const turned = a + (row % 2) * 0.314
    s.add('stone', row === 2 ? '#e6e1d8' : c.stone, chip(0.41, 0.23, row === 2 ? 0.32 : 0.26, 0.07), { p: [Math.sin(turned) * 0.62, y, Math.cos(turned) * 0.62], r: [0, turned, 0], vary: 0.16 })
  })
  s.add('skin', c.water, drum(0.54, 0.54, 0.44, 22, 0.01))
  for (const k of [-1, 1]) {
    s.add('wood', c.wood, box(0.14, 1.06, 0.14, 0.04), { p: [k * 0.62, 0.62, 0] })
    s.add('wood', c.woodDark, chip(0.12, 0.44, 0.12, 0.03), { p: [k * 0.62, 1.52, 0.17], r: [-0.9, 0, 0] })
    s.add('wood', c.woodDark, chip(0.12, 0.44, 0.12, 0.03), { p: [k * 0.62, 1.52, -0.17], r: [0.9, 0, 0] })
    for (let row = 0; row < 3; row++) for (let i = 0; i < 5; i++) {
      s.add('roof', color, chip(0.355, 0.09, 0.33, 0.04), { p: [(i - 2) * 0.35 + (row % 2 ? 0.03 : -0.03), 1.55 + row * 0.155, k * (0.52 - row * 0.21)], r: [k * 0.66, 0, 0], vary: 0.16 })
    }
  }
  s.add('wood', '#f0c283', box(1.86, 0.12, 0.18, 0.05), { p: [0, 1.92, 0] })
  s.add('wood', c.woodDark, drum(0.075, 0.075, 1.36, 12), { p: [0.68, 1.26, 0], r: [0, 0, pi / 2] })
  s.add('straw', '#f0d49a', drum(0.115, 0.115, 0.3, 14, 0.03), { p: [0.15, 1.26, 0], r: [0, 0, pi / 2] })
  s.add('metal', c.gold, tube([[0.7, 1.26, 0], [0.84, 1.26, 0], [0.86, 1.06, 0], [0.98, 1.05, 0]], 0.03, 0.03, 8, 14))
  s.add('straw', '#f0d49a', drum(0.022, 0.022, 0.36, 8, 0.005), { p: [0, 0.94, 0.1] })
  s.within({ p: [0, 0.66, 0.1] }, () => {
    s.add('wood', '#dba05c', drum(0.17, 0.13, 0.25, 14, 0.02))
    s.add('metal', '#aab2c6', hoop(0.155, 0.018), { p: [0, 0.16, 0], r: lying })
    s.add('metal', '#aab2c6', hoop(0.15, 0.014, pi), { p: [0, 0.23, 0] })
  })
  const coins: [V3, V3][] = [[[0.36, 0.7, 0.52], [0.1, 0, 0]], [[0.45, 0.735, 0.44], [0.2, 0, 0.15]], [[-0.4, 0.7, 0.5], [0, 0, 0.1]], [[0.72, 0.02, 0.42], [0, 0, 0.1]]]
  for (const [p, r] of coins) s.add('metal', c.gold, drum(0.085, 0.085, 0.035, 14, 0.01), { p, r })
  for (const [x, z, seed] of [[-0.68, 0.36, 1], [-0.52, 0.56, 2]]) s.add('leaf', mix(c.leaf, '#d8f25c', seed * 0.1), puff(0.17, seed, 0.05), { p: [x, 0.1, z] })
  s.within({ p: [-0.66, 0.16, 0.52] }, () => bloom(s, c.white, 0.1))
}

const models: Record<Priced, { size: number; draw: (s: Sculpt, color: string) => void }> = {
  barrel: { size: 1.15, draw: barrel },
  flowers: { size: 0.95, draw: flowers },
  mailbox: { size: 0.92, draw: mailbox },
  crates: { size: 1.02, draw: crates },
  lamp: { size: 1.1, draw: lamp },
  pine: { size: 0.78, draw: starpine },
  bench: { size: 0.92, draw: catbench },
  campfire: { size: 0.74, draw: campfire },
  snowman: { size: 0.85, draw: snowman },
  well: { size: 0.72, draw: well },
  fountain: { size: 0.76, draw: fountain }
}

export const drawBeside = (s: Sculpt, look: Look) => {
  const item = besideOf(look)
  if (item === 'none') return
  if (isPriced(item)) models[item].draw(s, look.color)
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
  const put = isPriced(item) ? { p: [x + 0.1, 0, z + 0.1] as V3, s: models[item].size }
    : item === 'banner' ? { p: [x, 0.875 * size, z] as V3, r: [0, r[1], 0] as V3, s: size }
      : { p: [x, y, z] as V3, r, s: size }
  s.within(put, () => drawBeside(s, look))
}

const red = '#f0503f'
export const yard: Record<Yard, Plant> = {
  'beside-flowers': { draw: (s) => flowers(s, red), fade: 0.6, reach: 1.3, solid: 0.5, size: 1, still: true },
  'beside-mailbox': { draw: (s) => mailbox(s, red), fade: 0.6, reach: 1.5, solid: 0.25, size: 1, still: true },
  'beside-crates': { draw: crates, fade: 0.6, reach: 1.3, solid: 0.5, size: 1, still: true },
  'beside-pine': { draw: (s) => starpine(s, red), fade: 1, reach: 2.4, solid: 0.3, size: 0.95, still: true },
  'beside-bench': { draw: (s) => catbench(s, red), fade: 0.6, reach: 1.4, solid: 0.6, size: 1, still: true },
  'beside-campfire': { draw: campfire, fade: 0.4, reach: 1.3, solid: 0.6, size: 0.9, still: true },
  'beside-snowman': { draw: (s) => snowman(s, red), fade: 0.6, reach: 1.7, solid: 0.45, size: 0.95, still: true },
  'beside-well': { draw: (s) => well(s, red), fade: 0.8, reach: 2.1, solid: 0.65, size: 0.9, still: true },
  'beside-fountain': { draw: (s) => fountain(s, red), fade: 0.8, reach: 2, solid: 0.75, size: 0.92, still: true }
}
