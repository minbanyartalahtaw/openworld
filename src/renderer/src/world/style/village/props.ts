import type { Emblem, Look, Tool } from '../types'
import { dress, palette as c } from './tokens'
import { type Sculpt, blob, box, chip, cut, drum, hoop, mix, poly, puff, starShape, tube, turn } from '../shapes'

const pi = Math.PI

export const drawTool = (s: Sculpt, tool: Tool, color: string) => {
  const handle = (h: number, y: number, r = 0.055) => s.add('wood', c.wood, drum(r, r * 1.15, h, 12), { p: [0, y, 0] })
  if (tool === 'hammer') {
    handle(1.15, -0.4)
    s.add('metal', '#cfd6e4', box(0.72, 0.38, 0.4, 0.07), { p: [0, 0.62, 0] })
    s.add('metal', c.gold, box(0.17, 0.44, 0.46, 0.05), { p: [0, 0.59, 0] })
    s.add('metal', '#e6ebf5', box(0.1, 0.46, 0.47, 0.05), { p: [0.36, 0.58, 0] })
    s.add('metal', '#e6ebf5', box(0.1, 0.46, 0.47, 0.05), { p: [-0.36, 0.58, 0] })
    s.add('cloth', color, drum(0.075, 0.075, 0.26, 12), { p: [0, -0.12, 0] })
  } else if (tool === 'brush') {
    handle(1.05, -0.45, 0.06)
    s.add('wood', color, blob(0.15, 0.2, 0.15), { p: [0, -0.45, 0] })
    s.add('metal', c.gold, drum(0.13, 0.09, 0.24, 14), { p: [0, 0.56, 0] })
    s.add('straw', '#f7dca6', turn([[0.13, 0], [0.2, 0.16], [0.19, 0.3], [0, 0.34]], 16, true), { p: [0, 0.78, 0] })
    s.add('skin', color, turn([[0.17, 0], [0.215, 0.1], [0.13, 0.28], [0.03, 0.44], [0, 0.45]], 16, true), { p: [0, 0.96, 0] })
  } else if (tool === 'pencil') {
    s.add('roof', color, drum(0.115, 0.115, 1.2, 6, 0.02), { p: [0, -0.4, 0] })
    s.add('wood', '#f7d6a0', drum(0.045, 0.115, 0.24, 6, 0.01), { p: [0, 0.8, 0] })
    s.add('skin', c.ink, turn([[0.046, 0], [0, 0.12]], 8), { p: [0, 1.04, 0] })
    s.add('metal', c.gold, drum(0.125, 0.125, 0.12, 14), { p: [0, -0.5, 0] })
    s.add('skin', '#ff8f9c', blob(0.24, 0.24, 0.24, 2.6), { p: [0, -0.58, 0] })
  } else if (tool === 'lens') {
    handle(0.75, -0.4, 0.065)
    s.add('metal', c.gold, drum(0.09, 0.09, 0.12, 12), { p: [0, 0.32, 0] })
    s.add('metal', c.gold, hoop(0.33, 0.07), { p: [0, 0.76, 0] })
    s.add('skin', '#bff0ff', drum(0.3, 0.3, 0.06, 24, 0.02), { p: [0, 0.76, -0.03], r: [pi / 2, 0, 0] })
    s.add('skin', c.white, chip(0.07, 0.26, 0.02, 0.01), { p: [-0.1, 0.84, 0.045], r: [0, 0, -0.6] })
  } else if (tool === 'banner') {
    handle(2.1, -0.9)
    s.add('metal', c.gold, blob(0.2, 0.26, 0.2), { p: [0, 1.28, 0] })
    s.add('wood', c.wood, drum(0.045, 0.045, 0.72, 10), { p: [0.36, 1.05, 0.02], r: [0, 0, pi / 2] })
    s.add('cloth', color, cut('flag', poly([[-0.3, 0], [0.3, 0], [0.3, -0.72], [0, -0.52], [-0.3, -0.72]]), 0.04, 0.025), { p: [0.02, 1.02, 0.07] })
    s.add('metal', '#fff3c4', cut('flagstar', starShape(0.17, 0.08), 0.04, 0.02), { p: [0.02, 0.72, 0.1] })
  } else {
    handle(0.34, -0.16, 0.06)
    s.add('metal', c.gold, blob(0.17, 0.17, 0.17), { p: [0, -0.2, 0] })
    s.add('metal', c.gold, box(0.46, 0.11, 0.15, 0.05), { p: [0, 0.17, 0] })
    s.add('wood', '#f0c283', cut('blade', poly([[-0.11, 0], [0.11, 0], [0.12, 0.62], [0, 0.84], [-0.12, 0.62]]), 0.05, 0.035), { p: [0, 0.27, 0] })
  }
}

export const drawEmblem = (s: Sculpt, name: Emblem) => {
  if (name === 'chat') {
    s.add('plaster', '#ffffff', box(1.5, 1, 0.42, 0.2), { p: [0, 0.3, 0] })
    s.add('plaster', '#ffffff', cut('tail', poly([[-0.2, 0.2], [0.25, 0.2], [-0.3, -0.25]]), 0.26, 0.05), { p: [-0.25, 0.22, 0] })
    for (const x of [-0.4, 0, 0.4]) s.add('skin', '#2f9df4', blob(0.25, 0.25, 0.2), { p: [x, 0.8, 0.2] })
  } else if (name === 'group') {
    for (const [x, z, tone] of [[-0.45, -0.2, '#2f9df4'], [0.45, -0.2, '#6cc02f'], [0, 0.18, '#ffb21e']] as [number, number, string][]) {
      s.add('cloth', tone, turn([[0.42, 0], [0.44, 0.12], [0.36, 0.42], [0.14, 0.58], [0, 0.6]], 18, true), { p: [x, 0, z] })
      s.add('skin', '#f8c9a4', blob(0.56, 0.54, 0.52, 2.3), { p: [x, 0.84, z] })
      s.add('cloth', tone, turn([[0.31, 0], [0.29, 0.14], [0.14, 0.27], [0, 0.29]], 18, true), { p: [x, 0.9, z - 0.03] })
    }
  } else if (name === 'book') {
    for (const k of [-1, 1]) {
      s.add('cloth', '#f0503f', box(0.86, 0.1, 1.16, 0.05), { p: [k * 0.41, 0.2, 0], r: [0, 0, k * 0.22] })
      s.add('plaster', '#fff8e6', box(0.76, 0.19, 1.02, 0.07), { p: [k * 0.39, 0.29, 0], r: [0, 0, k * 0.22] })
      for (let i = 0; i < 4; i++) s.add('skin', '#c9ab84', chip(0.48, 0.02, 0.05, 0.01), { p: [k * 0.37, 0.485, -0.32 + i * 0.2], r: [0, 0, k * 0.22] })
    }
    s.add('cloth', c.gold, chip(0.12, 0.03, 0.8, 0.01), { p: [0.16, 0.46, 0.26] })
  } else if (name === 'star') {
    s.add('metal', c.gold, cut('bigstar', starShape(0.72, 0.4), 0.26, 0.12), { p: [0, 0.75, 0] })
  } else if (name === 'gear') {
    s.add('metal', '#c4cde0', drum(0.52, 0.52, 0.34, 24, 0.07), { p: [0, 0.75, -0.17], r: [pi / 2, 0, 0] })
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * pi * 2
      s.add('metal', '#c4cde0', chip(0.28, 0.28, 0.32, 0.06), { p: [Math.cos(a) * 0.57, 0.75 + Math.sin(a) * 0.57, 0], r: [0, 0, a] })
    }
    s.add('metal', c.gold, drum(0.25, 0.25, 0.44, 20, 0.06), { p: [0, 0.75, -0.2], r: [pi / 2, 0, 0] })
    s.add('skin', c.ink, drum(0.11, 0.11, 0.05, 16, 0.01), { p: [0, 0.75, 0.21], r: [pi / 2, 0, 0] })
  } else if (name === 'house') {
    s.add('plaster', c.plaster, box(1, 0.72, 0.8, 0.08))
    for (const k of [-1, 1]) s.add('roof', '#f0503f', box(0.95, 0.17, 1.1, 0.07), { p: [k * 0.34, 0.86, 0], r: [0, 0, -k * 0.72] })
    s.add('wood', c.woodDark, box(0.32, 0.5, 0.1, 0.05), { p: [0, 0, 0.4] })
  } else if (name === 'alert') {
    s.add('skin', '#f0503f', turn([[0.13, 0], [0.24, 0.62], [0.17, 0.75], [0, 0.78]], 18, true), { p: [0, 0.5, 0] })
    s.add('skin', '#f0503f', blob(0.32, 0.32, 0.32), { p: [0, 0.2, 0] })
  } else {
    s.add('leaf', '#7bd633', tube([[-0.5, 0.75, 0], [-0.14, 0.38, 0], [0.55, 1.15, 0]], 0.13, 0.15, 12, 16))
  }
}

export const barrel = (s: Sculpt) => {
  s.add('wood', c.wood, turn([[0, 0], [0.24, 0], [0.31, 0.2], [0.32, 0.36], [0.31, 0.5], [0.25, 0.7], [0.2, 0.7], [0.2, 0.65], [0, 0.65]], 14))
  for (const y of [0.16, 0.53]) s.add('metal', '#aab2c6', hoop(0.303, 0.03), { p: [0, y, 0], r: [pi / 2, 0, 0] })
}

export const crate = (s: Sculpt) => {
  s.add('wood', '#dba05c', box(0.58, 0.58, 0.58, 0.05))
  for (const y of [0, 0.48]) for (const k of [-1, 1]) {
    s.add('wood', c.wood, box(0.68, 0.12, 0.12, 0.04), { p: [0, y, k * 0.28] })
    s.add('wood', c.wood, box(0.12, 0.12, 0.68, 0.04), { p: [k * 0.28, y, 0] })
  }
}

export const lamp = (s: Sculpt) => {
  s.add('stone', c.stone, drum(0.17, 0.22, 0.2, 12), {})
  s.add('wood', c.woodDark, drum(0.06, 0.08, 1.35, 10), { p: [0, 0.15, 0] })
  s.add('glow', c.glow, blob(0.3, 0.36, 0.3, 3), { p: [0, 1.65, 0] })
  s.add('metal', c.gold, turn([[0.25, 0], [0.13, 0.16], [0, 0.22]], 12), { p: [0, 1.8, 0] })
  s.add('metal', c.gold, drum(0.16, 0.13, 0.09, 12), { p: [0, 1.42, 0] })
}

export const well = (s: Sculpt) => {
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * pi * 2
    for (const y of [0.14, 0.4]) s.add('stone', c.stone, chip(0.44, 0.26, 0.26, 0.08), { p: [Math.sin(a + y) * 0.62, y, Math.cos(a + y) * 0.62], r: [0, a + y, 0], vary: 0.2 })
  }
  s.add('skin', c.water, drum(0.52, 0.52, 0.3, 18))
  for (const k of [-1, 1]) {
    s.add('wood', c.wood, box(0.13, 1.35, 0.13, 0.04), { p: [k * 0.62, 0.3, 0] })
    s.add('roof', '#f0503f', box(1.7, 0.13, 0.75, 0.06), { p: [0, 1.65, k * 0.27], r: [k * 0.62, 0, 0] })
  }
  s.add('wood', c.woodDark, drum(0.07, 0.07, 1.3, 10), { p: [0.65, 1.3, 0], r: [0, 0, pi / 2] })
}

export const campfire = (s: Sculpt) => {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * pi * 2
    s.add('stone', c.stone, blob(0.34, 0.26, 0.3, 3, 12), { p: [Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62], r: [0, a, 0], vary: 0.25 })
  }
  for (let i = 0; i < 4; i++) s.add('wood', c.woodDark, drum(0.08, 0.09, 0.85, 10), { p: [Math.cos(i * 1.57) * 0.36, 0.08, Math.sin(i * 1.57) * 0.36], r: [0, -i * 1.57, 0.85] })
  const flame = turn([[0, 0], [0.26, 0.12], [0.28, 0.34], [0.13, 0.68], [0, 0.98]], 14, true)
  s.add('glow', '#ff8a2a', flame, { p: [0, 0.2, 0] })
  s.add('glow', '#ffb62e', flame, { p: [0.15, 0.18, 0.13], s: 0.72 })
  s.add('glow', '#ffe98a', flame, { p: [0.12, 0.16, 0.26], s: 0.46 })
}

export const wall = (s: Sculpt, long = 1, gold = false) => {
  s.add('stone', c.stoneDark, box(long, 0.62, 0.44, 0.08))
  for (let i = 0; i < Math.round(long * 2); i++) s.add('stone', c.stone, chip(0.46, 0.27, 0.54, 0.08), { p: [-long / 2 + 0.25 + i * 0.5, 0.2, 0], vary: 0.18 })
  for (let i = 0; i < Math.round(long * 2); i++) s.add('stone', c.stone, chip(0.4, 0.26, 0.5, 0.08), { p: [-long / 2 + 0.25 + i * 0.5, 0.49, 0], vary: 0.18 })
  for (let i = 0; i < long; i++) s.add('stone', gold ? c.gold : '#dedad6', box(0.56, 0.24, 0.6, 0.09), { p: [-long / 2 + 0.5 + i, 0.6, 0], vary: 0.08 })
}

export const post = (s: Sculpt) => {
  s.add('stone', c.stone, box(0.74, 1.05, 0.74, 0.12, 0.92))
  s.add('stone', '#dedad6', box(0.9, 0.22, 0.9, 0.09), { p: [0, 0.98, 0] })
  s.add('metal', c.gold, blob(0.4, 0.4, 0.4), { p: [0, 1.33, 0] })
}

export const sign = (s: Sculpt, look: Look) => {
  s.add('stone', c.stone, blob(0.95, 0.5, 0.85, 3, 14), { p: [0, 0.12, 0] })
  s.within({ p: [0, 0.75, 0], r: [0, 0.15, 0.1], s: 1.25 }, () => drawTool(s, dress(look).tool, look.color))
}

export const flowers = (s: Sculpt, tones = ['#ff7f8e', '#ffd23d', '#ffffff', '#b98aff']) => {
  tones.forEach((tone, i) => {
    const [x, z] = [Math.cos(i * 2.4) * 0.1 * (i + 1), Math.sin(i * 2.4) * 0.1 * (i + 1)]
    s.add('leaf', '#4ea32c', drum(0.02, 0.025, 0.25, 6, 0.01), { p: [x, 0, z] })
    s.add('leaf', '#5eb534', blob(0.26, 0.08, 0.12, 2, 8), { p: [x + 0.08, 0.05, z] })
    for (let k = 0; k < 5; k++) s.add('skin', tone, blob(0.13, 0.07, 0.13, 2, 8), { p: [x + Math.cos(k * 1.26) * 0.08, 0.26, z + Math.sin(k * 1.26) * 0.08] })
    s.add('skin', tone === '#ffd23d' ? '#ff9a2e' : '#ffd23d', blob(0.1, 0.1, 0.1, 2, 8), { p: [x, 0.29, z] })
  })
}

export const tree = (s: Sculpt, tone = c.leaf, seed = 1) => {
  s.add('wood', '#a5642f', turn([[0.42, 0], [0.24, 0.16], [0.17, 0.5], [0.2, 1.05], [0, 1.1]], 12, true))
  const tufts: [number, number, number, number, number][] = [
    [0, 1.55, 0, 0.88, 0], [0.55, 1.3, 0.28, 0.58, -0.06], [-0.5, 1.36, 0.32, 0.6, -0.03], [0.02, 1.25, -0.5, 0.6, -0.08], [0.18, 2.15, 0.06, 0.62, 0.16], [-0.32, 1.95, -0.1, 0.55, 0.1]]
  tufts.forEach(([x, y, z, r, k], i) => s.add('leaf', k > 0 ? mix(tone, '#d8f25c', k * 2.4) : mix(tone, '#1d7a4c', -k * 3), puff(r, seed + i, 0.05), { p: [x, y, z] }))
}

export const pine = (s: Sculpt, tone = c.pine) => {
  s.add('wood', c.woodDark, drum(0.17, 0.25, 0.7, 10))
  ;[[0.98, 0.45], [0.78, 1.1], [0.54, 1.72]].forEach(([r, y], i) => {
    s.add('leaf', mix(tone, '#c8ee62', i * 0.14), turn([[0, 0.12], [r * 0.6, 0.02], [r * 0.96, 0], [r, 0.09], [r * 0.62, 0.46], [r * 0.2, 0.92], [0, 1]], 16, true), { p: [0, y, 0], r: [0.03 * (i - 1), i, 0] })
  })
}

export const bush = (s: Sculpt, tone = c.leaf, berries = true) => {
  for (const [x, z, r, i] of [[0, 0, 0.42, 1], [0.36, 0.1, 0.31, 2], [-0.35, 0.08, 0.33, 3], [0.05, 0.28, 0.3, 4]]) s.add('leaf', mix(tone, '#d8f25c', (i % 2) * 0.16), puff(r, i, 0.05), { p: [x, r * 0.72, z] })
  if (berries) for (const [x, y, z] of [[0.2, 0.48, 0.36], [-0.3, 0.52, 0.32], [0.02, 0.4, 0.55], [0.48, 0.4, 0.3], [-0.08, 0.72, 0.24]]) s.add('skin', '#ff5a5f', blob(0.12, 0.12, 0.12, 2, 10), { p: [x, y, z] })
}

export const rock = (s: Sculpt, seed = 1) => {
  s.add('stone', c.stone, blob(1, 0.86, 0.86, 3.4, 16), { p: [0, 0.3, 0], r: [0.1, seed, 0.12] })
  s.add('stone', '#bdb9ba', blob(0.62, 0.5, 0.58, 3.2, 14), { p: [0.56, 0.16, 0.24], r: [0, seed * 2, 0.2] })
  s.add('leaf', c.leaf, blob(0.6, 0.14, 0.5, 2.2, 12), { p: [-0.05, 0.71, 0], r: [0.1, seed, 0.12] })
}

export const stump = (s: Sculpt) => {
  s.add('wood', '#a5642f', turn([[0.46, 0], [0.32, 0.14], [0.29, 0.42], [0, 0.42]], 14))
  s.add('wood', '#f3cd92', drum(0.25, 0.25, 0.05, 14, 0.01), { p: [0, 0.4, 0] })
  s.add('wood', c.wood, hoop(0.13, 0.015), { p: [0, 0.45, 0], r: [pi / 2, 0, 0] })
  s.add('skin', '#f0503f', turn([[0.16, 0], [0.13, 0.1], [0, 0.15]], 12, true), { p: [0.44, 0.17, 0.2] })
  s.add('skin', '#fff3d9', drum(0.05, 0.06, 0.18, 8), { p: [0.44, 0, 0.2] })
}

export const fence = (s: Sculpt) => {
  for (const x of [-0.45, 0, 0.45]) s.add('wood', c.wood, box(0.14, 0.72, 0.12, 0.05), { p: [x, 0, 0], r: [0, 0, x * 0.08], vary: 0.15 })
  for (const y of [0.2, 0.46]) s.add('wood', '#dba05c', box(1.12, 0.11, 0.08, 0.03), { p: [0, y, 0.07] })
}

export const mailbox = (s: Sculpt, color: string) => {
  s.add('wood', c.wood, box(0.13, 0.78, 0.13, 0.04))
  s.add('roof', color, box(0.4, 0.34, 0.56, 0.13), { p: [0, 0.72, 0] })
  s.add('metal', c.gold, box(0.05, 0.3, 0.14, 0.02), { p: [0.23, 0.84, -0.08] })
  s.add('wood', c.woodDark, box(0.24, 0.05, 0.03, 0.01), { p: [0, 0.88, 0.28] })
}

export const forum = (s: Sculpt, color: string) => {
  for (const k of [-1, 1]) {
    s.add('stone', c.stone, box(0.42, 0.3, 0.42, 0.08), { p: [k * 1.3, 0, 3.35] })
    s.add('wood', c.wood, box(0.24, 2.5, 0.24, 0.06), { p: [k * 1.3, 0.1, 3.35] })
    s.add('metal', c.gold, blob(0.3, 0.3, 0.3), { p: [k * 1.3, 2.72, 3.35] })
    s.add('cloth', color, cut('banner', poly([[-0.2, 0], [0.2, 0], [0.2, -1], [0, -0.78], [-0.2, -1]]), 0.04, 0.02), { p: [k * 1.3, 1.95, 3.52] })
  }
  s.add('wood', c.woodDark, box(3, 0.2, 0.2, 0.06), { p: [0, 2.2, 3.35] })
  s.add('roof', color, box(1.75, 0.72, 0.16, 0.08), { p: [0, 1.98, 3.42] })
  s.within({ p: [0, 2.02, 3.62], s: 0.42 }, () => drawEmblem(s, 'group'))
  s.add('wood', c.woodDark, drum(0.32, 0.5, 0.55, 18))
  s.add('wood', '#dba05c', drum(0.78, 0.78, 0.16, 32, 0.06), { p: [0, 0.52, 0] })
  s.add('cloth', color, drum(0.58, 0.58, 0.04, 32, 0.01), { p: [0, 0.68, 0] })
  s.within({ p: [0, 0.72, 0], r: [0, pi / 4, 0], s: 0.5 }, () => drawEmblem(s, 'chat'))
}

export const banner = (s: Sculpt, color: string) => {
  s.add('stone', c.stone, drum(0.16, 0.2, 0.16, 12))
  s.add('wood', c.wood, drum(0.045, 0.055, 1.6, 10), { p: [0, 0.1, 0] })
  s.add('cloth', color, cut('memberflag', poly([[0, 0], [0.62, -0.2], [0, -0.44]]), 0.05, 0.03), { p: [0.04, 1.6, 0] })
  s.add('metal', c.gold, blob(0.14, 0.14, 0.14), { p: [0, 1.74, 0] })
}

export const crown = (s: Sculpt) => { s.within({ p: [0, 1.72, 0], s: 0.46 }, () => drawEmblem(s, 'star')) }

export const bin = (s: Sculpt) => {
  s.add('metal', '#f0503f', drum(0.5, 0.38, 0.95, 20, 0.06))
  for (let i = 0; i < 9; i++) s.add('metal', '#ff8a7a', chip(0.07, 0.68, 0.05, 0.02), { p: [Math.sin(i * 0.7) * 0.46, 0.46, Math.cos(i * 0.7) * 0.46], r: [0.13 * Math.cos(i * 0.7), i * 0.7, -0.13 * Math.sin(i * 0.7)] })
  s.add('metal', '#ffd7cf', drum(0.5, 0.58, 0.16, 20, 0.05), { p: [0, 0.98, 0] })
  s.add('metal', '#ffd7cf', hoop(0.17, 0.05, pi), { p: [0, 1.13, 0] })
}

export const curb = (s: Sculpt) => { s.add('stone', '#efe9dd', chip(0.96, 0.2, 0.22, 0.06), { p: [0, 0.06, 0] }) }
