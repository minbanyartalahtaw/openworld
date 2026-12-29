import type { Scenery } from '../../../../../shared/shop'
import { type Sculpt, type V3, archShape, blob, box, chip, cut, drum, hoop, mix, poly, puff, starShape, tube, turn } from '../shapes'
import type { Plant } from '../types'
import { duck, eyes, lying, petals, ring } from './beside'
import { bloom, bush, pine, tree } from './props'
import { palette as c } from './tokens'

const pi = Math.PI
const [red, cream, blossom] = ['#f0503f', '#fff3d9', '#ff9ec7']
const mound = (s: Sculpt, w: number, d = w) => s.add('leaf', c.leaf, blob(w, 0.16, d, 2.4, 16), { p: [0, 0.03, 0] })
const leaf = (s: Sculpt, p: V3, r: V3, size = 1) => s.add('leaf', '#5eb534', blob(0.32, 0.05, 0.2, 2, 10), { p, r, s: size })

const sunflowers = (s: Sculpt) => {
  mound(s, 1.4, 1)
  const stems: [number, number, number, number][] = [[-0.42, 0.06, 1.02, 0.84], [0.44, 0.12, 0.8, 0.74], [0.02, -0.12, 1.42, 1.08]]
  for (const [x, z, high, size] of stems) {
    s.add('leaf', '#4ea32c', tube([[x * 0.8, 0, z], [x * 1.08, high * 0.5, z - 0.05], [x, high, z]], 0.045, 0.035, 8, 10))
    for (const k of [-1, 1]) leaf(s, [x + k * 0.15, high * (0.42 + k * 0.08), z + 0.02], [0.2, 0, k * 0.5], size)
    s.within({ p: [x, high, z + 0.05], r: [-0.18, x * 0.5, 0], s: size }, () => {
      for (const [r, z, turned, tone] of [[0.27, 0, 0, '#ffab1f'], [0.23, 0.035, pi / 12, '#ffd23d']] as const) s.within({ p: [0, 0, z], r: [0, 0, turned] }, () => {
        ring(12, r, (px, py, a) => s.add('skin', tone, blob(0.14, 0.3, 0.045, 2, 10), { p: [px, py, 0], r: [0, 0, -a] }))
      })
      s.add('skin', '#8a4c26', blob(0.42, 0.42, 0.17), { p: [0, 0, 0.04] })
      s.within({ p: [0, 0.03, 0], s: 0.94 }, () => eyes(s, 0.075, 0, 0.135, 0.05))
      s.add('skin', c.ink, hoop(0.055, 0.012, pi), { p: [0, -0.03, 0.13], r: [0, 0, pi] })
    })
  }
  for (const [x, z, tone] of [[-0.12, 0.4, '#ffffff'], [0.22, 0.42, '#ff7f8e']] as const) bloom(s, tone, 0.16, [x, 0.03, z])
}

const gnome = (s: Sculpt) => {
  mound(s, 1.05, 0.9)
  for (const k of [-1, 1]) {
    s.add('skin', '#6b3d22', blob(0.3, 0.22, 0.42, 2.4, 14), { p: [k * 0.17, 0.14, 0.1] })
    s.add('cloth', '#2f7fd6', tube([[k * 0.3, 0.82, 0], [k * 0.46, 0.66, 0.1], [k * 0.44, 0.52, 0.24]], 0.115, 0.1, 10, 8))
    s.add('skin', cream, blob(0.18, 0.18, 0.18, 2, 12), { p: [k * 0.44, 0.48, 0.28] })
  }
  s.add('cloth', '#3f97ee', turn([[0.28, 0.16], [0.42, 0.22], [0.42, 0.44], [0.34, 0.8], [0.2, 0.94], [0, 0.96]], 20, true))
  s.add('wood', c.woodDark, hoop(0.41, 0.04), { p: [0, 0.42, 0], r: lying })
  s.add('metal', c.gold, chip(0.18, 0.15, 0.06, 0.03), { p: [0, 0.42, 0.43] })
  s.add('skin', '#f8c9a4', blob(0.54, 0.5, 0.48), { p: [0, 1.08, 0.02] })
  s.add('plaster', '#ffffff', turn([[0, -0.44], [0.12, -0.32], [0.25, -0.1], [0.28, 0.06], [0.16, 0.1], [0, 0.1]], 16, true), { p: [0, 0.98, 0.13], s: [1, 1, 0.68] })
  for (const k of [-1, 1]) s.add('plaster', '#ffffff', blob(0.22, 0.11, 0.12, 2, 12), { p: [k * 0.1, 1.02, 0.28], r: [0, 0, -k * 0.3] })
  s.add('skin', '#ff9a86', blob(0.15, 0.14, 0.15, 2, 12), { p: [0, 1.09, 0.31] })
  eyes(s, 0.13, 1.16, 0.23, 0.055)
  s.add('cloth', red, turn([[0.34, 0], [0.32, 0.08], [0.22, 0.34], [0.1, 0.66], [0, 0.86]], 20, true), { p: [0, 1.22, -0.03], r: [-0.12, 0, 0.1] })
  s.add('cloth', '#d8392b', hoop(0.31, 0.05), { p: [0, 1.25, -0.02], r: [pi / 2 - 0.12, 0, 0] })
  s.within({ p: [0.46, 0.06, 0.32] }, () => {
    s.add('wood', '#dba05c', drum(0.028, 0.028, 0.92, 8, 0.01))
    s.add('metal', '#aab2c6', box(0.2, 0.24, 0.05, 0.02), { p: [0, -0.04, 0] })
    s.add('wood', c.wood, box(0.2, 0.06, 0.06, 0.02), { p: [0, 0.9, 0] })
  })
  for (const [x, z, tone] of [[-0.44, 0.24, '#ffd23d'], [-0.3, 0.4, '#ffffff']] as const) bloom(s, tone, 0.12, [x, 0.03, z])
}

const pumpkin = (s: Sculpt, p: V3, size: number, tone: string, tilt = 0) => s.within({ p, r: [tilt * 0.3, tilt * 5, tilt], s: size }, () => {
  ring(9, 0.2, (x, z, a, i) => s.add('skin', i % 2 ? tone : mix(tone, '#ffffff', 0.09), blob(0.36, 0.58, 0.44, 2.2, 16), { p: [x, 0.29, z], r: [0, a, 0] }))
  s.add('leaf', '#6f8f34', tube([[0, 0.5, 0], [0.02, 0.64, 0], [0.12, 0.74, 0.03]], 0.07, 0.045, 8, 6))
})
const pumpkins = (s: Sculpt) => {
  mound(s, 1.7, 1.4)
  s.within({ p: [-0.26, 0.05, -0.26], r: [0, 0.3, 0] }, () => {
    s.add('straw', '#f2c65a', box(0.96, 0.5, 0.56, 0.1))
    for (const k of [-1, 1]) s.add('wood', '#c0673a', box(0.05, 0.52, 0.58, 0.02), { p: [k * 0.24, 0, 0] })
  })
  pumpkin(s, [0.34, 0.03, 0.26], 1.05, '#ff8a2a')
  pumpkin(s, [-0.3, 0.55, -0.26], 0.68, '#ffa53d', 0.08)
  pumpkin(s, [-0.42, 0.03, 0.38], 0.62, '#fff0d0', -0.1)
  s.add('leaf', '#5eb534', tube([[0.36, 0.1, -0.3], [0.7, 0.06, -0.12], [0.78, 0.06, 0.3], [0.5, 0.05, 0.68], [0.06, 0.06, 0.66]], 0.03, 0.02, 7, 18))
  for (const [x, z, a] of [[0.72, -0.16, 0.6], [0.8, 0.36, 2], [0.42, 0.7, 3.2], [0, 0.62, 4.4]]) leaf(s, [x, 0.13, z], [0.25, a, 0.2], 0.95)
}

const toadstool = (s: Sculpt, p: V3, size: number, tilt = 0) => s.within({ p, r: [0, 0, tilt], s: size }, () => {
  s.add('plaster', cream, turn([[0.13, 0], [0.09, 0.12], [0.08, 0.34], [0, 0.36]], 12, true))
  s.add('skin', red, turn([[0, 0.3], [0.25, 0.27], [0.27, 0.33], [0.2, 0.46], [0, 0.54]], 16, true))
  for (const [x, y, z] of [[0, 0.52, 0.05], [0.16, 0.43, 0.12], [-0.15, 0.44, 0.13], [0.02, 0.41, 0.22]]) s.add('skin', c.white, blob(0.08, 0.05, 0.08, 2, 8), { p: [x, y, z] })
})
const mushroom = (s: Sculpt) => {
  mound(s, 1.7, 1.5)
  s.add('plaster', '#fff0cf', turn([[0.5, 0], [0.52, 0.12], [0.44, 0.42], [0.4, 0.82], [0.46, 1], [0, 1]], 24, true))
  s.add('plaster', '#ffe2b8', turn([[0, 0.98], [0.5, 0.92], [0.86, 0.84], [0.9, 0.9], [0, 1.06]], 28))
  s.add('skin', red, turn([[0.88, 0.84], [0.95, 0.9], [0.92, 1.06], [0.74, 1.38], [0.4, 1.62], [0, 1.7]], 28, true))
  const dots: [number, number, number, number][] = [[0.1, 1.05, 0.9, 0.24], [0.95, 1.12, 0.84, 0.2], [-0.8, 1.14, 0.83, 0.23], [0.45, 1.42, 0.65, 0.24], [-0.4, 1.46, 0.6, 0.2], [2, 1.2, 0.8, 0.24], [-1.9, 1.2, 0.8, 0.22], [2.9, 1.3, 0.74, 0.25], [0.4, 1.655, 0.2, 0.22]]
  for (const [a, y, r, size] of dots) s.within({ r: [0, a, 0] }, () => s.add('skin', c.white, blob(size, size, 0.07, 2, 14), { p: [0, y, r], r: [-Math.min(1.45, (y - 0.95) * 1.9), 0, 0] }))
  s.within({ p: [0, 0.04, 0.47], r: [-0.06, 0, 0] }, () => {
    s.add('wood', c.woodDark, cut('gnomeframe', archShape(0.42, 0.62), 0.05, 0.02))
    s.add('wood', '#dba05c', cut('gnomedoor', archShape(0.32, 0.55), 0.06, 0.015), { p: [0, 0, 0.03] })
    s.add('metal', c.gold, blob(0.06, 0.06, 0.06, 2, 8), { p: [0.09, 0.26, 0.08] })
  })
  for (const k of [-1, 1]) s.within({ p: [k * 0.34, 0.62, 0.245], r: [0, k * 0.95, 0] }, () => {
    s.add('wood', c.woodDark, hoop(0.105, 0.028), { p: [0, 0, 0.02] })
    s.add('glow', c.glow, drum(0.1, 0.1, 0.04, 16, 0.01), { p: [0, 0, 0], r: lying })
  })
  s.within({ p: [0.5, 1.4, -0.22], r: [0, 0.3, -0.06] }, () => {
    s.add('stone', c.stone, drum(0.1, 0.12, 0.42, 12, 0.02))
    s.add('stone', c.stoneDark, drum(0.14, 0.14, 0.08, 12, 0.02), { p: [0, 0.4, 0] })
  })
  for (const [x, z, w] of [[0.02, 0.72, 0.3], [-0.06, 0.92, 0.24]]) s.add('stone', c.stone, drum(w / 2, w / 2, 0.08, 12, 0.03), { p: [x, 0.05, z] })
  toadstool(s, [-0.68, 0.03, 0.36], 0.9, 0.12)
  toadstool(s, [-0.46, 0.03, 0.6], 0.58, -0.1)
  toadstool(s, [0.7, 0.03, 0.34], 0.7, -0.14)
}

const picnic = (s: Sculpt) => {
  for (const k of [-1, 1]) {
    for (const t of [-1, 1]) s.add('wood', c.woodDark, box(0.1, 0.84, 0.1, 0.03), { p: [k * 0.52, 0, t * 0.44], r: [-t * 0.5, 0, 0] })
    s.add('wood', c.woodDark, box(0.1, 0.09, 1.5, 0.03), { p: [k * 0.52, 0.3, 0] })
    for (const row of [0, 1]) s.add('wood', '#dba05c', box(1.6, 0.08, 0.16, 0.03), { p: [0, 0.38, k * (0.58 + row * 0.175)], vary: 0.12 })
  }
  for (let i = 0; i < 4; i++) s.add('wood', '#d1924e', box(1.6, 0.08, 0.2, 0.03), { p: [0, 0.7, (i - 1.5) * 0.205], vary: 0.12 })
  for (let x = 0; x < 6; x++) for (let z = 0; z < 5; z++) s.add('cloth', (x + z) % 2 ? '#fffaf0' : red, chip(0.178, 0.02, 0.178, 0.004), { p: [(x - 2.5) * 0.178, 0.795, (z - 2) * 0.178] })
  for (const k of [-1, 1]) for (let x = 0; x < 6; x++) s.add('cloth', x % 2 ? red : '#fffaf0', chip(0.178, 0.18, 0.02, 0.004), { p: [(x - 2.5) * 0.178, 0.71, k * 0.455] })
  s.within({ p: [-0.24, 0.8, -0.1], r: [0, 0.3, 0] }, () => {
    s.add('straw', '#d99a4e', box(0.42, 0.24, 0.3, 0.05, 1.12))
    s.add('straw', '#b8733a', box(0.49, 0.06, 0.36, 0.03), { p: [0, 0.21, 0] })
    s.add('straw', '#b8733a', hoop(0.19, 0.022, pi), { p: [0, 0.24, 0] })
    s.add('straw', '#e8b565', tube([[-0.16, 0.27, 0.05], [0, 0.31, 0.06], [0.18, 0.28, 0.02]], 0.055, 0.05, 8, 6))
    s.add('skin', red, blob(0.13, 0.13, 0.13, 2, 10), { p: [0.02, 0.29, -0.08] })
  })
  s.within({ p: [0.26, 0.8, 0.16], r: [0, -0.35, 0] }, () => {
    s.add('plaster', c.white, drum(0.2, 0.16, 0.03, 18, 0.01))
    const slice = (r: number) => poly([[-r, 0], ...Array.from({ length: 11 }, (_, i): [number, number] => [-Math.cos((i / 10) * pi) * r, -Math.sin((i / 10) * pi) * r])])
    for (const [z, r] of [[-0.05, -0.16], [0.06, 0.12]]) s.within({ p: [0, 0.03, z], r: [r, 0, pi] }, () => {
      s.add('skin', '#4fae3a', cut('rind', slice(0.18), 0.05, 0.004), { p: [0, 0, 0] })
      s.add('skin', '#ff5f66', cut('melon', slice(0.145), 0.066, 0.004), { p: [0, -0.002, 0] })
    })
  })
  s.within({ p: [0.3, 0.8, -0.24] }, () => {
    s.add('skin', '#ffe066', drum(0.1, 0.09, 0.24, 14, 0.02))
    s.add('plaster', c.white, drum(0.105, 0.105, 0.03, 14, 0.01), { p: [0, 0.24, 0] })
    s.add('skin', red, drum(0.013, 0.013, 0.22, 6, 0.004), { p: [0.03, 0.22, 0], r: [0, 0, -0.25] })
  })
  bloom(s, '#ffd23d', 0.14, [-0.68, 0, 0.32])
}

const cherry = (s: Sculpt) => {
  tree(s, blossom, 3, '#ffe9f4')
  const spots: V3[] = [[0.42, 1.72, 0.66], [-0.36, 1.62, 0.78], [0.02, 1.36, 0.88], [0.86, 1.48, 0.62], [-0.82, 1.5, 0.66], [0.3, 2.26, 0.62], [-0.18, 2.16, 0.6], [0.94, 1.38, -0.1], [-0.98, 1.44, 0.1], [0.5, 2.5, -0.1], [-0.5, 2.36, 0.1]]
  spots.forEach((p, i) => s.within({ p, r: [0.95, 0, -p[0] * 0.7], s: 1.05 }, () => bloom(s, i % 3 ? '#ffd9ea' : c.white)))
  ring(9, 0.74, (x, z, a, i) => s.add('skin', i % 2 ? '#ffc4dd' : blossom, blob(0.15, 0.03, 0.1, 2, 8), { p: [x * (0.7 + (i % 3) * 0.2), 0.03, z * (0.7 + (i % 3) * 0.2)], r: [0, a * 3, 0] }))
}

const pond = (s: Sculpt) => {
  s.add('leaf', c.leaf, blob(2.1, 0.12, 1.86, 2.4, 22), { p: [0, 0.01, 0] })
  s.add('skin', '#2ea9d8', drum(0.84, 0.84, 0.1, 30, 0.01), { p: [0, 0.02, 0], s: [1, 1, 0.88] })
  s.add('skin', '#5fd0f2', drum(0.66, 0.66, 0.02, 30, 0.005), { p: [0.03, 0.115, 0.02], s: [1, 1, 0.86] })
  ring(15, 1, (x, z, a, i) => s.add('stone', i % 3 ? c.stone : '#e6e1d8', blob(0.34 + (i % 4) * 0.03, 0.22 + (i % 2) * 0.05, 0.25, 3, 14), { p: [x * 0.88, 0.09, z * 0.78], r: [0, a, 0], vary: 0.18 }))
  for (const [x, z, r, a] of [[-0.4, 0.26, 0.2, 0.4], [-0.16, 0.44, 0.13, 2.6], [0.48, -0.28, 0.17, 4]]) {
    s.add('leaf', '#4caf3f', cut(`pad${r}`, poly([[0, 0], ...Array.from({ length: 19 }, (_, i): [number, number] => [Math.cos(0.3 + (i / 18) * 5.7) * r, Math.sin(0.3 + (i / 18) * 5.7) * r])]), 0.02, 0.008), { p: [x, 0.15, z], r: [pi / 2, 0, a] })
  }
  s.within({ p: [-0.42, 0.17, 0.24] }, () => {
    for (const [count, r, tilt, tone] of [[7, 0.1, 1, '#ff9ec7'], [5, 0.05, 0.5, '#ffd0e4']] as const) ring(count, r, (x, z, a) => s.within({ p: [x, 0.05, z], r: [0, a, 0] }, () => s.add('skin', tone, blob(0.1, 0.2, 0.05, 2, 10), { r: [tilt, 0, 0] })))
    s.add('skin', '#ffd23d', blob(0.08, 0.08, 0.08, 2, 8), { p: [0, 0.08, 0] })
  })
  s.within({ p: [0.16, 0.12, 0.08], r: [0, 0.5, 0], s: 1.25 }, () => duck(s))
  s.within({ p: [0.52, 0.12, 0.26], r: [0, 0.3, 0], s: 0.68 }, () => duck(s))
  for (const [x, z, high, tilt] of [[-0.56, -0.5, 0.86, 0.08], [-0.42, -0.6, 1.04, -0.03], [-0.28, -0.62, 0.78, -0.12]]) s.within({ p: [x, 0.05, z], r: [0, 0, tilt] }, () => {
    s.add('leaf', '#4ea32c', drum(0.018, 0.024, high, 6, 0.005))
    s.add('wood', '#8a4c26', blob(0.1, 0.27, 0.1, 2.6, 12), { p: [0, high - 0.1, 0] })
    s.add('leaf', '#6cc02f', tube([[0.02, 0, 0.02], [0.08, high * 0.45, 0.04], [0.2, high * 0.7, 0.06]], 0.035, 0.008, 6, 8))
  })
}

const arch = (s: Sculpt) => {
  for (const [x, z, w] of [[-0.08, 0.6, 0.42], [0.1, 0.2, 0.46], [-0.06, -0.22, 0.44], [0.08, -0.6, 0.4]]) s.add('stone', c.stone, blob(w, 0.1, 0.32, 3, 14), { p: [x, 0.03, z], vary: 0.12 })
  const bow = Array.from({ length: 13 }, (_, i): V3 => [-Math.cos((i / 12) * pi) * 0.76, 1.3 + Math.sin((i / 12) * pi) * 0.7, 0])
  for (const z of [-0.24, 0.24]) {
    s.within({ p: [0, 0, z] }, () => s.add('wood', '#fffaf0', tube(bow, 0.05, 0.05, 8, 28)))
    for (const k of [-1, 1]) s.add('wood', '#fffaf0', box(0.1, 1.34, 0.1, 0.03), { p: [k * 0.76, 0, z] })
  }
  for (const k of [-1, 1]) {
    for (const y of [0.28, 0.62, 0.96]) s.add('wood', '#fffaf0', box(0.06, 0.06, 0.48, 0.02), { p: [k * 0.76, y, 0] })
    s.add('wood', '#c9803f', box(0.42, 0.24, 0.72, 0.05, 1.08), { p: [k * 0.8, 0, 0] })
  }
  const vine: V3[] = [...[0.34, 0.66, 0.98].map((y): V3 => [-0.77, y, 0]), ...bow.filter((_, i) => i % 2 === 0), ...[0.98, 0.66, 0.34].map((y): V3 => [0.77, y, 0])]
  vine.forEach(([x, y, z], i) => {
    s.add('leaf', mix(c.leaf, '#d8f25c', (i % 3) * 0.12), puff(0.2 + (i % 2) * 0.04, i + 1, 0.08), { p: [x, y, z], s: [1, 1, 1.45] })
    const lift = y > 1.3 ? Math.atan2(x, y - 1.3) : (Math.sign(x) * pi) / 2
    for (const [k, turned, out] of [[0, 1.2, 0.02], [1, 1.3, 0.13], [2, 0.3, 0.2]]) s.within({ p: [x + Math.sin(lift) * out + (k ? 0.05 : -0.07), y + Math.cos(lift) * out + (k ? 0.04 : -0.06), 0.34 - k * 0.13], r: [turned, 0, -lift * (k / 2)], s: 1.12 }, () => bloom(s, ['#ff7fae', '#ffffff', '#ffb3cf', petals[3]][(i + k) % 4]))
  })
}

const windmill = (s: Sculpt) => {
  mound(s, 1.8, 1.7)
  s.add('stone', c.stoneDark, drum(0.62, 0.68, 0.3, 22, 0.05))
  ring(12, 0.64, (x, z, a) => s.add('stone', c.stone, chip(0.3, 0.2, 0.12, 0.05), { p: [x, 0.17, z], r: [0, a, 0], vary: 0.2 }))
  s.add('plaster', c.plaster, drum(0.42, 0.58, 1.32, 24, 0.04), { p: [0, 0.28, 0] })
  for (const [y, r] of [[0.34, 0.585], [1.56, 0.44]]) s.add('wood', c.wood, hoop(r, 0.04), { p: [0, y, 0], r: lying })
  s.add('roof', red, turn([[0, 0.02], [0.56, 0], [0.57, 0.07], [0.34, 0.38], [0.12, 0.66], [0, 0.72]], 24), { p: [0, 1.58, 0] })
  s.add('metal', c.gold, blob(0.14, 0.16, 0.14, 2, 12), { p: [0, 2.32, 0] })
  s.within({ p: [0, 0.26, 0.56], r: [-0.12, 0, 0] }, () => {
    s.add('wood', c.woodDark, cut('millframe', archShape(0.38, 0.58), 0.08, 0.02))
    s.add('wood', '#dba05c', cut('milldoor', archShape(0.28, 0.51), 0.08, 0.015), { p: [0, 0, 0.03] })
    s.add('metal', c.gold, blob(0.05, 0.05, 0.05, 2, 8), { p: [0.08, 0.24, 0.09] })
  })
  s.add('wood', c.woodDark, drum(0.075, 0.075, 0.4, 12, 0.02), { p: [0, 1.46, 0.36], r: lying })
  s.within({ p: [0, 1.46, 0.72], r: [0, 0, 0.42] }, () => {
    for (let i = 0; i < 4; i++) s.within({ r: [0, 0, (i * pi) / 2] }, () => {
      s.add('wood', c.woodDark, box(0.065, 0.98, 0.05, 0.02))
      s.add('cloth', '#fffaf0', chip(0.25, 0.66, 0.025, 0.01), { p: [0.145, 0.6, 0] })
      for (const y of [0.29, 0.6, 0.91]) s.add('wood', c.wood, chip(0.29, 0.035, 0.05, 0.01), { p: [0.14, y, 0.01] })
      s.add('wood', c.wood, chip(0.035, 0.66, 0.05, 0.01), { p: [0.27, 0.6, 0.01] })
    })
    s.add('metal', c.gold, blob(0.2, 0.2, 0.16, 2, 14), { p: [0, 0, 0.04] })
  })
  s.within({ p: [0.62, 0.03, 0.42], r: [0, 0.4, 0] }, () => {
    s.add('cloth', '#f0d49a', blob(0.32, 0.38, 0.28, 2.6, 14), { p: [0, 0.18, 0] })
    s.add('cloth', '#d9b36c', drum(0.09, 0.06, 0.1, 10, 0.02), { p: [0, 0.35, 0] })
  })
  for (const [x, z, tone] of [[-0.62, 0.42, '#ffd23d'], [-0.46, 0.6, '#ff7f8e']] as const) bloom(s, tone, 0.18, [x, 0.03, z])
}

const statue = (s: Sculpt) => {
  const shade = '#e59a1c'
  s.add('stone', c.stoneDark, box(1.5, 0.16, 1.5, 0.06))
  s.add('stone', c.stone, box(1.22, 0.16, 1.22, 0.06), { p: [0, 0.15, 0] })
  s.add('stone', '#e6e1d8', box(0.98, 0.5, 0.98, 0.08), { p: [0, 0.3, 0] })
  s.add('stone', c.stone, box(1.14, 0.13, 1.14, 0.05), { p: [0, 0.78, 0] })
  s.add('metal', c.gold, chip(0.56, 0.32, 0.05, 0.04), { p: [0, 0.55, 0.5] })
  s.add('skin', red, cut('luck', starShape(0.12, 0.06), 0.03, 0.01), { p: [0, 0.545, 0.54] })
  s.within({ p: [0, 0.9, 0] }, () => {
    s.add('metal', c.gold, turn([[0.3, 0], [0.4, 0.08], [0.4, 0.3], [0.28, 0.62], [0.16, 0.72], [0, 0.74]], 22, true), { s: [1, 1, 0.9] })
    s.add('metal', '#ffe48a', blob(0.44, 0.5, 0.18), { p: [0, 0.32, 0.29], r: [-0.18, 0, 0] })
    for (const k of [-1, 1]) {
      s.add('metal', c.gold, blob(0.25, 0.15, 0.34, 2.2, 14), { p: [k * 0.2, 0.08, 0.32] })
      s.add('metal', c.gold, turn([[0.13, 0], [0.09, 0.13], [0, 0.26]], 12), { p: [k * 0.2, 1.12, 0], r: [0, 0, -k * 0.25] })
      s.add('skin', '#ff8f7a', turn([[0.075, 0], [0, 0.16]], 10), { p: [k * 0.2, 1.14, 0.06], r: [0, 0, -k * 0.25], s: [1, 1, 0.8] })
      s.add('skin', c.ink, hoop(0.05, 0.014, pi), { p: [k * 0.13, 0.97, 0.275], r: [0, k * 0.35, 0] })
      for (const y of [0.86, 0.91]) s.add('skin', shade, chip(0.15, 0.014, 0.014, 0.005), { p: [k * 0.26, y, 0.235], r: [0, k * 0.8, k * (y - 0.88) * 5] })
    }
    s.add('metal', c.gold, blob(0.66, 0.56, 0.54, 2.2), { p: [0, 0.94, 0.02] })
    s.add('metal', '#ffe48a', blob(0.24, 0.15, 0.12, 2, 12), { p: [0, 0.87, 0.26] })
    s.add('skin', '#ff7f6e', blob(0.07, 0.05, 0.05, 2, 8), { p: [0, 0.92, 0.32] })
    s.add('cloth', red, hoop(0.225, 0.05), { p: [0, 0.68, 0.02], r: lying })
    s.add('metal', '#ffe48a', blob(0.14, 0.14, 0.13, 2, 12), { p: [0, 0.62, 0.26] })
    s.add('metal', c.gold, tube([[0.26, 0.5, 0.06], [0.44, 0.6, 0.14], [0.46, 0.86, 0.2]], 0.1, 0.09, 10, 10))
    s.add('metal', '#ffe48a', blob(0.22, 0.23, 0.2, 2, 14), { p: [0.46, 0.96, 0.22] })
    s.add('metal', c.gold, tube([[-0.2, 0.52, 0.12], [-0.34, 0.36, 0.28], [-0.2, 0.26, 0.4]], 0.1, 0.09, 10, 10))
    s.add('metal', '#ffe48a', drum(0.16, 0.16, 0.05, 18, 0.015), { p: [-0.1, 0.27, 0.42], r: [pi / 2 - 0.15, 0, 0] })
    s.add('metal', c.gold, tube([[0.2, 0.08, -0.28], [0.52, 0.1, -0.24], [0.54, 0.34, -0.18], [0.44, 0.48, -0.2]], 0.075, 0.06, 10, 14))
  })
  for (const [x, z, y] of [[0.5, 0.62, 0.16], [0.57, 0.55, 0.2], [-0.56, 0.6, 0.16]]) s.add('metal', c.gold, drum(0.085, 0.085, 0.035, 14, 0.01), { p: [x, y, z], r: [0.08, 0, 0.06] })
}

export const scenery: Record<Scenery, Plant> = {
  sunflowers: { draw: sunflowers, fade: 0.6, reach: 1.4, solid: 0.3, size: 0.95, still: true },
  gnome: { draw: gnome, fade: 0.6, reach: 1.5, solid: 0.3, size: 0.75, still: true },
  pumpkins: { draw: pumpkins, fade: 0.6, reach: 1.3, solid: 0.6, size: 0.95 },
  mushroom: { draw: mushroom, fade: 0.8, reach: 1.7, solid: 0.6, size: 0.95, still: true },
  picnic: { draw: picnic, fade: 0.6, reach: 1.3, solid: 0.7, size: 0.95 },
  cherry: { draw: cherry, fade: 1.6, reach: 2.4, solid: 0.3, size: 0.92 },
  pond: { draw: pond, fade: 0.2, reach: 1.4, solid: 0.8, size: 0.95, still: true },
  arch: { draw: arch, fade: 0.6, reach: 1.9, solid: 0, size: 1.05, still: true },
  windmill: { draw: windmill, fade: 1.2, reach: 2.2, solid: 0.6, size: 1.05, still: true },
  statue: { draw: statue, fade: 0.8, reach: 2, solid: 0.65, size: 0.9, still: true }
}

export const garden = (s: Sculpt, { draw, size }: Plant) => {
  s.add('leaf', '#8ccb3f', drum(1.9, 2, 0.2, 36, 0.08), { p: [0, -0.2, 0] })
  s.within({ p: [-1.15, 0, -0.95], s: 0.72 }, () => tree(s, c.leaf, 1))
  s.within({ p: [1.2, 0, -0.9], s: 0.62 }, () => pine(s))
  s.within({ p: [-1.4, 0, 0.5], s: 0.6 }, () => bush(s))
  for (const [x, z, tone] of [[1.35, 0.45, '#ffd23d'], [1.5, 0.2, '#ffffff'], [1.15, 0.8, '#b98aff']] as const) bloom(s, tone, 0.2, [x, 0, z])
  s.within({ p: [0, 0, 0.15], s: size }, () => draw(s))
}
