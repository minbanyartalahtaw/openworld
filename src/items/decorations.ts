import { type Decorations, type Sculpt, type V3, archShape, blob, bloom, box, chip, cut, drum, duck, eyes, hoop, lying, mix, palette as c, petals, pine, poly, puff, ring, starShape, tree, tube, turn } from '../renderer/src/world/style/village/kit'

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

const snow = '#f3f8ff'

const flowers = (s: Sculpt) => {
  s.add('wood', red, box(0.86, 0.36, 0.58, 0.06, 1.22), { p: [0.04, 0.3, 0] })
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

const bench = (s: Sculpt) => {
  for (const k of [-1, 1]) {
    s.add('metal', '#6b6f86', tube([[k * 0.56, 0, -0.26], [k * 0.56, 0.36, -0.2], [k * 0.56, 0.98, -0.34]], 0.05, 0.045, 8, 10))
    s.add('metal', '#6b6f86', tube([[k * 0.62, 0, 0.3], [k * 0.62, 0.4, 0.27], [k * 0.62, 0.66, 0.24], [k * 0.62, 0.7, 0], [k * 0.62, 0.68, -0.26]], 0.05, 0.04, 8, 20))
    s.add('metal', c.gold, blob(0.12, 0.12, 0.12, 2, 10), { p: [k * 0.56, 1, -0.35] })
  }
  for (const z of [-0.16, 0.02, 0.2]) s.add('wood', '#dba05c', box(1.36, 0.08, 0.16, 0.03), { p: [0, 0.42, z], vary: 0.12 })
  for (const y of [0.62, 0.83]) s.add('wood', '#c98a4b', box(1.36, 0.17, 0.07, 0.03), { p: [0, y, -0.2 - (y - 0.62) * 0.3], r: [-0.18, 0, 0] })
  s.add('cloth', red, blob(1.08, 0.15, 0.56, 3.4), { p: [0, 0.53, 0.04] })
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
const catbench = (s: Sculpt) => {
  bench(s)
  s.within({ p: [0.03, 0.57, 0.02], s: 1.4 }, () => cat(s))
}

const mailbox = (s: Sculpt) => {
  s.add('leaf', c.leaf, blob(0.74, 0.16, 0.6, 2.4, 14), { p: [0, 0.04, 0] })
  s.add('wood', c.wood, box(0.16, 0.86, 0.16, 0.04))
  s.add('wood', c.woodDark, box(0.42, 0.1, 0.62, 0.04), { p: [0, 0.8, 0] })
  s.within({ p: [0, 0.89, 0] }, () => {
    s.add('roof', red, cut('mailbody', archShape(0.5, 0.52), 0.72, 0.03))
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

const snowman = (s: Sculpt) => {
  s.add('plaster', snow, blob(1.24, 0.16, 1.1, 2.4), { p: [0, 0.03, 0] })
  s.add('plaster', snow, blob(0.92, 0.82, 0.88, 2.2), { p: [0, 0.42, 0] })
  s.add('plaster', snow, blob(0.7, 0.66, 0.68, 2.1), { p: [0, 1.02, 0] })
  s.add('cloth', red, hoop(0.25, 0.085), { p: [0, 0.8, 0], r: lying })
  s.add('cloth', red, chip(0.17, 0.42, 0.07, 0.03), { p: [0.17, 0.62, 0.38], r: [-0.12, 0.2, 0.12] })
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
    s.add('cloth', red, drum(0.243, 0.24, 0.1, 22, 0.01), { p: [0, 0.06, 0] })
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

const starpine = (s: Sculpt) => {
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
    s.add('cloth', red, box(0.36, 0.28, 0.36, 0.04))
    for (const turned of [0, pi / 2]) s.add('cloth', '#fff6e0', box(0.09, 0.3, 0.38, 0.015), { r: [0, turned, 0] })
    for (const k of [-1, 1]) s.add('cloth', '#fff6e0', blob(0.18, 0.1, 0.1, 2, 10), { p: [k * 0.09, 0.34, 0], r: [0, 0, k * 0.5] })
  })
}

const fountain = (s: Sculpt) => {
  s.add('stone', c.stoneDark, drum(0.86, 0.92, 0.12, 28, 0.03))
  s.add('stone', c.stone, turn([[0.66, 0.08], [0.8, 0.12], [0.8, 0.38], [0.88, 0.4], [0.88, 0.48], [0.7, 0.48], [0.69, 0.16]], 28))
  ring(8, 0.8, (x, z, a) => s.add('roof', red, chip(0.26, 0.17, 0.05, 0.03), { p: [x, 0.25, z], r: [0, a, 0] }))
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

const well = (s: Sculpt) => {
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
      s.add('roof', red, chip(0.355, 0.09, 0.33, 0.04), { p: [(i - 2) * 0.35 + (row % 2 ? 0.03 : -0.03), 1.55 + row * 0.155, k * (0.52 - row * 0.21)], r: [k * 0.66, 0, 0], vary: 0.16 })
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

export const decorations: Decorations = {
  sunflowers: { draw: sunflowers, fade: 0.6, reach: 1.4, solid: 0.3, size: 0.95, still: true },
  flowers: { draw: flowers, fade: 0.6, reach: 1.3, solid: 0.5, size: 1, still: true },
  gnome: { draw: gnome, fade: 0.6, reach: 1.5, solid: 0.3, size: 0.75, still: true },
  mailbox: { draw: mailbox, fade: 0.6, reach: 1.5, solid: 0.25, size: 1, still: true },
  pumpkins: { draw: pumpkins, fade: 0.6, reach: 1.3, solid: 0.6, size: 0.95 },
  crates: { draw: crates, fade: 0.6, reach: 1.3, solid: 0.5, size: 1, still: true },
  mushroom: { draw: mushroom, fade: 0.8, reach: 1.7, solid: 0.6, size: 0.95, still: true },
  picnic: { draw: picnic, fade: 0.6, reach: 1.3, solid: 0.7, size: 0.95 },
  pine: { draw: starpine, fade: 1, reach: 2.4, solid: 0.3, size: 0.95, still: true },
  cherry: { draw: cherry, fade: 1.6, reach: 2.4, solid: 0.3, size: 0.92 },
  bench: { draw: catbench, fade: 0.6, reach: 1.4, solid: 0.6, size: 1, still: true },
  campfire: { draw: campfire, fade: 0.4, reach: 1.3, solid: 0.6, size: 0.9, still: true },
  pond: { draw: pond, fade: 0.2, reach: 1.4, solid: 0.8, size: 0.95, still: true },
  snowman: { draw: snowman, fade: 0.6, reach: 1.7, solid: 0.45, size: 0.95, still: true },
  arch: { draw: arch, fade: 0.6, reach: 1.9, solid: 0, size: 1.05, still: true },
  well: { draw: well, fade: 0.8, reach: 2.1, solid: 0.65, size: 0.9, still: true },
  windmill: { draw: windmill, fade: 1.2, reach: 2.2, solid: 0.6, size: 1.05, still: true },
  statue: { draw: statue, fade: 0.8, reach: 2, solid: 0.65, size: 0.9, still: true },
  fountain: { draw: fountain, fade: 0.8, reach: 2, solid: 0.75, size: 0.92, still: true }
}
