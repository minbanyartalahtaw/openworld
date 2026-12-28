import { barrel, crate, drawEmblem, drawTool, flowers } from './props'
import { type Sculpt, archShape, blob, box, chip, cut, drum, hoop, mix, poly, starShape, tube, turn } from '../shapes'
import type { Look } from '../types'
import { dress, palette as c } from './tokens'

const pi = Math.PI

const plinth = (s: Sculpt, w: number, d: number, h = 0.3) => {
  s.add('stone', c.stoneDark, box(w, h * 0.9, d, 0.08))
  const row = (n: number, long: number, place: (t: number) => { p: [number, number, number]; r: [number, number, number] }) => {
    for (let i = 0; i < n; i++) s.add('stone', c.stone, chip(long / n - 0.03, h, 0.26, 0.09), { ...place(-long / 2 + (long / n) * (i + 0.5)), vary: 0.2 })
  }
  row(Math.round(w * 1.7), w + 0.16, (t) => ({ p: [t, h / 2, d / 2], r: [0, 0, 0] }))
  row(Math.round(w * 1.7), w + 0.16, (t) => ({ p: [t, h / 2, -d / 2], r: [0, 0, 0] }))
  row(Math.round(d * 1.7), d + 0.16, (t) => ({ p: [w / 2, h / 2, t], r: [0, pi / 2, 0] }))
  row(Math.round(d * 1.7), d + 0.16, (t) => ({ p: [-w / 2, h / 2, t], r: [0, pi / 2, 0] }))
}

export const door = (s: Sculpt, size = 1, tone: string = c.wood) => {
  s.add('stone', c.stone, box(1.05 * size, 0.16, 0.5, 0.06), { p: [0, -0.02, 0.28] })
  s.add('wood', c.woodDark, cut('frame', archShape(0.86, 1.18), 0.14, 0.05), { s: [size, size, 1], p: [0, 0.1, 0] })
  s.add('wood', tone, cut('leaf', archShape(0.66, 1.05), 0.1, 0.03), { s: [size, size, 1], p: [0, 0.12, 0.09] })
  for (const x of [-0.11, 0.11]) s.add('wood', c.woodDark, chip(0.025, 0.82, 0.03, 0.01), { s: size, p: [x * size, 0.56 * size, 0.17] })
  for (const y of [0.32, 0.72]) s.add('metal', '#8b93aa', chip(0.62, 0.08, 0.04, 0.015), { s: size, p: [0, 0.12 + y * size, 0.18] })
  s.add('metal', c.gold, blob(0.11, 0.11, 0.11, 2, 10), { p: [0.22 * size, 0.12 + 0.5 * size, 0.21] })
}

export const pane = (s: Sculpt, w = 0.5, h = 0.58, box_ = true) => {
  s.add('wood', c.woodDark, box(w + 0.18, h + 0.18, 0.13, 0.05), { p: [0, -0.09, 0] })
  s.add('glow', c.glow, box(w, h, 0.06, 0.03), { p: [0, 0, 0.06] })
  s.add('wood', c.wood, chip(0.06, h, 0.05, 0.015), { p: [0, h / 2, 0.1] })
  s.add('wood', c.wood, chip(w, 0.06, 0.05, 0.015), { p: [0, h / 2, 0.1] })
  if (box_) {
    s.add('wood', c.wood, box(w + 0.24, 0.17, 0.24, 0.05), { p: [0, -0.24, 0.13] })
    ;['#ff7f8e', '#ffffff', '#ffd23d', '#ff7f8e'].forEach((tone, i) => {
      s.add('leaf', '#5eb534', blob(0.2, 0.18, 0.18, 2, 8), { p: [-w / 2 + (i * w) / 3, -0.05, 0.14] })
      s.add('skin', tone, blob(0.12, 0.12, 0.12, 2, 8), { p: [-w / 2 + (i * w) / 3, 0.03, 0.19] })
    })
  }
}

const curve = (t: number, half: number, h: number): [number, number] => [half * (1 - t), h * (0.62 * t + 0.38 * t * t)]

export const gable = (s: Sculpt, w: number, d: number, h: number, color: string, over = 0.32, stuff: 'roof' | 'straw' = 'roof') => {
  const half = w / 2 + over
  const rows = Math.max(4, Math.round(h * 2.6 + 1.5))
  const long = d + over * 1.7
  const cols = Math.round(long * 2.1)
  const line = Array.from({ length: 9 }, (_, i) => curve(i / 8, half, h))
  const tri: [number, number][] = [...line, ...line.slice(0, -1).reverse().map(([x, y]) => [-x, y] as [number, number])]
  s.add('plaster', c.plaster, cut(`gable${w},${h},${over}`, poly(tri), d - 0.12, 0.01), { p: [0, -0.04, 0] })
  for (const k of [-1, 1]) {
    for (let i = 0; i < rows; i++) {
      const [x1, y1] = curve(i / rows, half, h)
      const [x2, y2] = curve((i + 1) / rows, half, h)
      const tilt = Math.atan2(y2 - y1, x1 - x2)
      const deep = Math.hypot(x2 - x1, y2 - y1)
      for (let j = 0; j < cols + (i % 2); j++) {
        const tile = long / cols
        const z = -long / 2 + tile * (j + (i % 2 ? 0 : 0.5))
        const cutoff = i % 2 && (j === 0 || j === cols) ? 0.5 : 1
        const zz = i % 2 && j === 0 ? z + tile / 4 : i % 2 && j === cols ? z - tile / 4 : z
        s.add(stuff, mix(color, '#ffffff', (i / rows) * 0.1), chip(deep * 1.42, 0.13, tile * cutoff - 0.015, 0.055), { p: [k * ((x1 + x2) / 2 + 0.03), (y1 + y2) / 2 + 0.07, zz], r: [0, 0, -k * (tilt - 0.13)], vary: 0.17 })
      }
    }
    for (const z of [-1, 1]) for (let i = 0; i < 3; i++) {
      const [x1, y1] = curve(i / 3, half, h)
      const [x2, y2] = curve((i + 1) / 3, half, h)
      s.add('wood', '#dba05c', chip(Math.hypot(x2 - x1, y2 - y1) + 0.1, 0.2, 0.14, 0.05), { p: [(k * (x1 + x2)) / 2, (y1 + y2) / 2 - 0.02, z * (long / 2 + 0.02)], r: [0, 0, -k * Math.atan2(y2 - y1, x1 - x2)] })
    }
  }
  const caps = Math.round(long * 1.7)
  for (let i = 0; i < caps; i++) s.add(stuff, mix(color, '#ffffff', 0.2), chip(0.4, 0.2, long / caps - 0.01, 0.08), { p: [0, h + 0.09, -long / 2 + (long / caps) * (i + 0.5)], vary: 0.12 })
}

export const spire = (s: Sculpt, r: number, h: number, color: string, tip = true) => {
  const rows = Math.max(5, Math.round(h * 2.9))
  const at = (t: number) => r * (1 - t) * (1 - 0.32 * Math.sin(t * pi) * 0.7) + 0.02
  s.add('roof', mix(color, '#2a1030', 0.3), turn(Array.from({ length: 9 }, (_, i) => [at(i / 8) - 0.05, (h * i) / 8] as [number, number]), 20))
  for (let i = 0; i < rows; i++) {
    const [r1, r2] = [at(i / rows), at((i + 1) / rows)]
    const tilt = Math.atan2(h / rows, r1 - r2)
    const count = Math.max(6, Math.round(r1 * 11))
    for (let j = 0; j < count; j++) {
      const a = ((j + (i % 2) * 0.5) / count) * pi * 2
      const m = (r1 + r2) / 2 + 0.02
      s.within({ r: [0, a, 0] }, () => s.add('roof', mix(color, '#ffffff', (i / rows) * 0.12), chip((h / rows) * 1.6, 0.11, ((pi * 2 * r1) / count) * 0.99, 0.05), { p: [m, (h * (i + 0.45)) / rows + 0.02, 0], r: [0, 0, -(tilt - 0.12)], vary: 0.17 }))
    }
  }
  if (tip) {
    s.add('metal', c.gold, drum(0.05, 0.1, 0.24, 10), { p: [0, h - 0.06, 0] })
    s.add('metal', c.gold, blob(0.24, 0.24, 0.24), { p: [0, h + 0.26, 0] })
  }
}

const chimney = (s: Sculpt, h = 1.1) => {
  s.add('stone', c.stoneDark, box(0.46, h, 0.46, 0.06))
  for (let y = 0; y < h - 0.15; y += 0.24) for (const k of [-1, 1]) {
    s.add('stone', c.stone, chip(0.3, 0.21, 0.54, 0.06), { p: [k * 0.13 + ((y * 4) % 0.1), y + 0.12, 0], vary: 0.22 })
  }
  s.add('stone', '#dedad6', box(0.64, 0.16, 0.64, 0.06), { p: [0, h - 0.04, 0] })
}

const shell = (s: Sculpt, w: number, h: number, d: number, tone: string = c.plaster) => {
  s.add('plaster', tone, box(w, h, d, 0.05), { p: [0, 0.22, 0] })
  for (const x of [-1, 1]) for (const z of [-1, 1]) s.add('wood', c.wood, box(0.22, h + 0.04, 0.22, 0.06), { p: [(x * (w - 0.06)) / 2, 0.2, (z * (d - 0.06)) / 2], vary: 0.12 })
  for (const z of [-1, 1]) s.add('wood', c.wood, box(w + 0.24, 0.18, 0.2, 0.06), { p: [0, h + 0.12, (z * d) / 2] })
  for (const x of [-1, 1]) s.add('wood', c.wood, box(0.2, 0.18, d + 0.2, 0.06), { p: [(x * w) / 2, h + 0.12, 0] })
}

const tower = (s: Sculpt, r: number, h: number, color: string, roofH: number) => {
  s.add('stone', c.stone, drum(r * 1.05, r * 1.16, 0.55, 20, 0.08))
  for (let i = 0; i < 12; i++) s.add('stone', c.stone, chip(r * 0.52, 0.27, 0.2, 0.07), { p: [Math.sin(i * 0.524) * r * 1.07, 0.18 + (i % 2) * 0.17, Math.cos(i * 0.524) * r * 1.07], r: [0, i * 0.524, 0], vary: 0.22 })
  s.add('plaster', c.plaster, drum(r * 0.96, r, h, 24, 0.03), { p: [0, 0.4, 0] })
  s.add('wood', c.wood, hoop(r * 0.98, 0.09), { p: [0, h + 0.36, 0], r: [pi / 2, 0, 0] })
  s.within({ p: [0, h + 0.38, 0] }, () => spire(s, r * 1.38, roofH, color))
}

export const home = (s: Sculpt, look: Look, level = 2) => {
  const { kind, color, tool } = dress(look)
  if (level === 1) {
    plinth(s, 1.9, 1.8, 0.2)
    shell(s, 1.7, 0.95, 1.6, '#f3d9a8')
    s.within({ p: [0, 0.18, 0.82], s: 0.82 }, () => door(s))
    s.within({ p: [0, 1.15, 0] }, () => gable(s, 1.7, 1.6, 1.05, c.straw, 0.3, 'straw'))
    s.within({ p: [0.02, 1.75, 1.06], r: [0, 0, 0.6], s: 0.55 }, () => drawTool(s, tool, color))
    s.within({ p: [1.2, 0, 0.75], s: 0.8 }, () => barrel(s))
    return
  }
  if (kind === 'logo') {
    s.within({ p: [-0.1, 0, -0.1] }, () => tower(s, 1.12, 1.75, color, 1.95))
    s.within({ p: [-0.1, 0.18, 1.02] }, () => door(s, 0.95, color))
    s.within({ p: [0.9, 1.15, 0.35], r: [0, 1.2, 0] }, () => pane(s, 0.42, 0.52))
    s.within({ p: [-1.1, 1.15, 0.35], r: [0, -1.2, 0] }, () => pane(s, 0.42, 0.52))
    s.add('metal', c.gold, cut('rooftop', starShape(0.46, 0.24), 0.12, 0.06), { p: [-0.1, 4.75, -0.1], r: [0, pi / 4, 0] })
    s.within({ p: [1.12, 0, -0.55], s: 0.52 }, () => tower(s, 1, 1.5, mix(color, '#ff7fd0', 0.35), 1.9))
    s.within({ p: [1.2, 0.55, 0.95], r: [0.1, 0, -0.16], s: 1.25 }, () => drawTool(s, tool, color))
    s.within({ p: [-1.15, 0, 1.05] }, () => flowers(s))
    return
  }
  if (kind === 'research') {
    plinth(s, 2.5, 2.3)
    shell(s, 2.3, 1.2, 2.1)
    s.within({ p: [-0.45, 0.22, 1.06] }, () => door(s, 0.98, color))
    s.within({ p: [0.62, 0.72, 1.07] }, () => pane(s))
    for (const k of [-1, 1]) s.within({ p: [k * 1.16, 0.72, 0], r: [0, k * pi / 2, 0] }, () => pane(s, 0.6))
    s.add('wood', c.wood, box(2.62, 0.2, 2.42, 0.08), { p: [0, 1.42, 0] })
    s.within({ p: [0, 1.6, 0] }, () => {
      s.add('roof', color, turn([[1.2, 0], [1.19, 0.3], [0.98, 0.78], [0.56, 1.1], [0, 1.2]], 30, true))
      for (let i = 0; i < 8; i++) s.within({ r: [0, (i * pi) / 4, 0] }, () => s.add('metal', c.gold, tube([[1.21, 0, 0], [1.19, 0.32, 0], [0.98, 0.8, 0], [0.55, 1.12, 0], [0.1, 1.21, 0]], 0.05, 0.05, 8, 14)))
      s.add('metal', c.gold, hoop(1.22, 0.09), { r: [pi / 2, 0, 0] })
      s.within({ p: [0.1, 0.98, 0.12], r: [0, pi / 4, 0] }, () => {
        s.add('metal', c.gold, drum(0.17, 0.24, 1.35, 18), { p: [0, 0.05, -0.2], r: [0.95, 0, 0] })
        s.add('metal', '#5c78b8', drum(0.29, 0.26, 0.42, 18), { p: [0, 0.66, 0.68], r: [0.95, 0, 0] })
        s.add('skin', '#bff0ff', drum(0.23, 0.23, 0.05, 18, 0.01), { p: [0, 0.9, 1.01], r: [0.95, 0, 0] })
      })
    })
    s.within({ p: [1.52, 0.55, 1.12], r: [0, 0.4, -0.12], s: 1.2 }, () => drawTool(s, tool, color))
    ;['#f0503f', '#2f9df4', '#ffd23d'].forEach((tone, i) => s.add('cloth', tone, box(0.56, 0.14, 0.4, 0.04), { p: [-1.35, i * 0.14, 1.2], r: [0, i * 0.4, 0] }))
    return
  }
  const wide = kind === 'coordinator' ? 2.35 : 2.2
  plinth(s, wide + 0.2, 2.2)
  shell(s, wide, 1.25, 2)
  s.within({ p: [-0.35, 0.22, 1.02] }, () => door(s, 1, mix(color, c.woodDark, 0.25)))
  s.within({ p: [0.62, 0.72, 1.02] }, () => pane(s, 0.44))
  for (const k of [-1, 1]) s.within({ p: [(k * wide) / 2 + k * 0.01, 0.72, 0], r: [0, k * pi / 2, 0] }, () => pane(s, 0.6))
  s.within({ p: [0, 1.45, 0] }, () => gable(s, wide, 2, 1.55, color))
  s.add('metal', c.gold, hoop(0.26, 0.05), { p: [0, 1.92, 1.0] })
  s.add('glow', c.glow, drum(0.24, 0.24, 0.05, 20, 0.01), { p: [0, 1.92, 0.97], r: [pi / 2, 0, 0] })
  if (kind === 'coordinator') {
    s.within({ p: [0, 3.18, 0.6], s: 0.85 }, () => {
      s.add('metal', c.gold, turn([[0.42, 0], [0.45, 0.02], [0.52, 0.34], [0.46, 0.34], [0.4, 0.06]], 26))
      for (let i = 0; i < 6; i++) s.add('metal', c.gold, turn([[0.17, 0], [0.1, 0.14], [0, 0.34]], 8), { p: [Math.cos(i * 1.047) * 0.48, 0.28, Math.sin(i * 1.047) * 0.48] })
      for (let i = 0; i < 6; i++) s.add('skin', i % 2 ? '#2f9df4' : '#f0503f', blob(0.15, 0.15, 0.15, 2, 10), { p: [Math.cos(i * 1.047) * 0.48, 0.63, Math.sin(i * 1.047) * 0.48] })
    })
    s.within({ p: [1.5, 1.05, 1.15], r: [0, 0.4, 0], s: 1.2 }, () => drawTool(s, tool, '#f0503f'))
  }
  if (kind === 'frontend') {
    s.within({ p: [-0.62, 2.35, 0.1], r: [0, 0, 0.42] }, () => {
      s.add('metal', '#cfd6e4', drum(0.45, 0.36, 0.72, 20))
      s.add('skin', '#4cc3ff', drum(0.42, 0.42, 0.06, 20, 0.02), { p: [0, 0.68, 0] })
      s.add('metal', c.gold, hoop(0.44, 0.045, pi), { p: [0, 0.7, 0], r: [0, 0, 0] })
    })
    ;([['#4cc3ff', -1.02, 2.42, 0.3], ['#4cc3ff', -1.22, 2.12, 0.34], ['#ffd23d', 0.75, 2.28, 0.6], ['#7bd633', 0.98, 2.0, 0.1], ['#ffffff', 0.55, 2.55, -0.2]] as [string, number, number, number][]).forEach(([tone, x, y, z], i) =>
      s.add('skin', tone, blob(0.42 + (i % 2) * 0.16, 0.16, 0.42, 2, 14), { p: [x, y + 0.12, z], r: [0, 0, x < 0 ? 0.85 : -0.85] }))
    s.within({ p: [1.42, 0.6, 1.05], r: [0.1, 0, -0.18], s: 1.35 }, () => drawTool(s, tool, color))
    if (level === 3) {
      s.within({ p: [1.35, 0, -0.75], s: 0.72 }, () => tower(s, 0.95, 2.9, color, 1.9))
      s.add('metal', c.gold, box(2.95, 0.12, 0.12, 0.04), { p: [0, 1.48, 1.3] })
      s.within({ p: [0, 3.3, 1.1], s: 0.55 }, () => drawEmblem(s, 'star'))
    }
    s.within({ p: [-1.4, 0, 1.05] }, () => flowers(s))
  }
  if (kind === 'build') {
    s.within({ p: [0.55, 2.0, -0.45] }, () => chimney(s, 1.35))
    s.within({ p: [1.5, 0.55, 1.05], r: [0, 0.5, -0.12], s: 1.35 }, () => drawTool(s, tool, color))
    s.within({ p: [-1.55, 0, 0.75] }, () => crate(s))
    s.within({ p: [-1.6, 0.6, 0.72], r: [0, 0.5, 0], s: 0.72 }, () => crate(s))
    s.within({ p: [0, 2.35, 1.42], s: 0.62 }, () => drawEmblem(s, 'gear'))
  }
}

export const mansion = (s: Sculpt, color = '#3f6fe0') => {
  plinth(s, 3.9, 3.3, 0.4)
  s.within({ p: [0, 0.12, 0] }, () => {
    shell(s, 3.3, 1.6, 2.9)
    s.within({ p: [0, 0.26, 1.47] }, () => door(s, 1.28, color))
    s.within({ p: [1.12, 0.9, 1.47] }, () => pane(s, 0.5, 0.66))
    s.within({ p: [1.67, 0.9, 0], r: [0, pi / 2, 0] }, () => pane(s, 0.7, 0.66))
    s.within({ p: [0, 1.8, 0] }, () => gable(s, 3.3, 2.9, 1.9, color, 0.36))
  })
  s.within({ p: [0.95, 2.4, -0.7] }, () => chimney(s, 1.5))
  s.within({ p: [-1.6, 0, 1.1], s: 0.95 }, () => {
    tower(s, 1.05, 2.3, color, 1.7)
    s.within({ p: [0, 1.15, 1.02] }, () => pane(s, 0.5, 0.7))
    s.within({ p: [0, 2.95, 1.35], s: 0.7 }, () => drawEmblem(s, 'star'))
  })
  s.within({ p: [0, 2.85, 1.85], s: 0.7 }, () => drawEmblem(s, 'house'))
  s.within({ p: [1.75, 0, 1.95] }, () => flowers(s))
  s.within({ p: [1.9, 0, 1.0], s: 0.85 }, () => barrel(s))
}

const volume = (s: Sculpt, tone: string, w: number, h: number, d: number) => {
  s.add('plaster', '#fff8e6', box(w - 0.08, h - 0.06, d - 0.06, 0.03), { p: [0.04, 0.03, 0] })
  for (const y of [0, h - 0.06]) s.add('cloth', tone, box(w, 0.07, d, 0.03), { p: [0, y, 0] })
  s.add('cloth', tone, box(0.09, h, d, 0.04), { p: [-w / 2 + 0.03, 0, 0] })
}

export const library = (s: Sculpt, color = '#139a8f') => {
  const dark = mix(color, '#12303a', 0.35)
  plinth(s, 3.9, 3.4, 0.4)
  s.within({ p: [0, 0.12, 0] }, () => {
    shell(s, 3.4, 1.55, 2.6, '#fdf1d8')
    s.within({ p: [0, 0.26, 1.32] }, () => door(s, 1.25, color))
    for (const k of [-1, 1]) {
      s.within({ p: [k * 1.13, 0.8, 1.32] }, () => {
        pane(s, 0.5, 0.74, false)
        ;['#f0503f', '#ffb21e', '#2f9df4', '#9b5cf0'].forEach((tone, i) => s.add('cloth', tone, box(0.1, 0.26 + (i % 2) * 0.07, 0.08, 0.02), { p: [-0.18 + i * 0.12, 0, 0.14] }))
      })
      s.within({ p: [k * 1.72, 0.85, 0], r: [0, (k * pi) / 2, 0] }, () => pane(s, 0.9, 0.7, false))
      for (const x of [0.72, 1.58]) {
        s.add('stone', '#efe9dd', box(0.36, 0.2, 0.36, 0.06), { p: [k * x, 0.2, 1.72] })
        s.add('plaster', '#fffaf0', drum(0.13, 0.15, 1.35, 16, 0.03), { p: [k * x, 0.36, 1.72] })
        s.add('metal', c.gold, box(0.36, 0.14, 0.36, 0.05), { p: [k * x, 1.66, 1.72] })
      }
    }
    s.add('stone', c.stone, box(3.7, 0.24, 0.75, 0.07), { p: [0, -0.02, 1.7] })
    s.add('wood', '#dba05c', box(3.75, 0.2, 3.35, 0.07), { p: [0, 1.78, 0.2] })
    s.add('plaster', '#fdf1d8', cut('library-front', poly([[-1.72, 0], [1.72, 0], [0, 0.98]]), 3, 0.02), { p: [0, 1.95, 0.2] })
    for (const k of [-1, 1]) s.within({ p: [0, 3, 0.2], r: [0, 0, -k * 0.5] }, () => {
      for (let i = 0; i < 4; i++) s.add('plaster', i % 2 ? '#f2e2bf' : '#fffdf6', box(2.12 - i * 0.03, 0.09, 3.42 - i * 0.02, 0.03), { p: [k * 1.08, -0.08 - i * 0.085, 0] })
      s.add('roof', color, box(2.3, 0.15, 3.72, 0.07), { p: [k * 1.15, 0, 0] })
      for (const z of [-1, 1]) {
        s.add('metal', c.gold, box(0.5, 0.19, 0.5, 0.06), { p: [k * 2.08, -0.02, z * 1.64] })
        s.add('metal', c.gold, box(1.5, 0.05, 0.08, 0.02), { p: [k * 1.02, 0.13, z * 1.45] })
      }
      for (const x of [0.28, 1.76]) s.add('metal', c.gold, box(0.08, 0.05, 2.98, 0.02), { p: [k * x, 0.13, 0] })
    })
    s.add('roof', dark, drum(0.24, 0.24, 3.76, 20, 0.05), { p: [0, 3.02, -1.68], r: [pi / 2, 0, 0] })
    for (const z of [-1.25, -0.45, 0.85, 1.65]) s.add('metal', c.gold, drum(0.27, 0.27, 0.14, 20, 0.03), { p: [0, 3.02, z - 0.07], r: [pi / 2, 0, 0] })
    s.add('cloth', '#f0503f', box(0.26, 0.95, 0.06, 0.02), { p: [0.02, 2.05, 2.09] })
    s.within({ p: [0, 2.72, 2.1], r: [0.75, 0, 0], s: 0.9 }, () => drawEmblem(s, 'book'))
  })
  s.within({ p: [-1.95, 0, 2.05], r: [0, 0.3, 0] }, () => {
    volume(s, '#f0503f', 0.86, 0.24, 0.62)
    s.within({ p: [0.03, 0.24, 0], r: [0, 0.35, 0] }, () => volume(s, '#ffb21e', 0.78, 0.22, 0.56))
    s.within({ p: [0, 0.46, 0], r: [0, -0.2, 0] }, () => volume(s, '#2f9df4', 0.68, 0.2, 0.5))
  })
  s.within({ p: [1.95, 0, 2.05], r: [0, -0.35, 0] }, () => {
    volume(s, '#9b5cf0', 0.82, 0.24, 0.6)
    s.within({ p: [0, 0.24, 0], r: [0, 0.5, 0] }, () => volume(s, '#7bd633', 0.7, 0.2, 0.52))
  })
}
