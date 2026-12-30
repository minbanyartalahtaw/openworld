import { type Sculpt, archShape, blob, box, chip, cut, drum, hoop, mix, poly, turn } from '../shapes'
import { palette as c } from './tokens'

const pi = Math.PI

export const plinth = (s: Sculpt, w: number, d: number, h = 0.3) => {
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

export const chimney = (s: Sculpt, h = 1.1) => {
  s.add('stone', c.stoneDark, box(0.46, h, 0.46, 0.06))
  for (let y = 0; y < h - 0.15; y += 0.24) for (const k of [-1, 1]) {
    s.add('stone', c.stone, chip(0.3, 0.21, 0.54, 0.06), { p: [k * 0.13 + ((y * 4) % 0.1), y + 0.12, 0], vary: 0.22 })
  }
  s.add('stone', '#dedad6', box(0.64, 0.16, 0.64, 0.06), { p: [0, h - 0.04, 0] })
}

export const shell = (s: Sculpt, w: number, h: number, d: number, tone: string = c.plaster) => {
  s.add('plaster', tone, box(w, h, d, 0.05), { p: [0, 0.22, 0] })
  for (const x of [-1, 1]) for (const z of [-1, 1]) s.add('wood', c.wood, box(0.22, h + 0.04, 0.22, 0.06), { p: [(x * (w - 0.06)) / 2, 0.2, (z * (d - 0.06)) / 2], vary: 0.12 })
  for (const z of [-1, 1]) s.add('wood', c.wood, box(w + 0.24, 0.18, 0.2, 0.06), { p: [0, h + 0.12, (z * d) / 2] })
  for (const x of [-1, 1]) s.add('wood', c.wood, box(0.2, 0.18, d + 0.2, 0.06), { p: [(x * w) / 2, h + 0.12, 0] })
}

export const tower = (s: Sculpt, r: number, h: number, color: string, roofH: number) => {
  s.add('stone', c.stone, drum(r * 1.05, r * 1.16, 0.55, 20, 0.08))
  for (let i = 0; i < 12; i++) s.add('stone', c.stone, chip(r * 0.52, 0.27, 0.2, 0.07), { p: [Math.sin(i * 0.524) * r * 1.07, 0.18 + (i % 2) * 0.17, Math.cos(i * 0.524) * r * 1.07], r: [0, i * 0.524, 0], vary: 0.22 })
  s.add('plaster', c.plaster, drum(r * 0.96, r, h, 24, 0.03), { p: [0, 0.4, 0] })
  s.add('wood', c.wood, hoop(r * 0.98, 0.09), { p: [0, h + 0.36, 0], r: [pi / 2, 0, 0] })
  s.within({ p: [0, h + 0.38, 0] }, () => spire(s, r * 1.38, roofH, color))
}
