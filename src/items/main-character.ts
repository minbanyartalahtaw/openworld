import { type MainCharacters, type Sculpt, type V3, blob, box, chip, curvy, cut, drape, drum, fall, hood, hoodEdge, hoop, lock, lying, onFace, palette as c, poly, starShape, tube, turn } from '../renderer/src/world/style/village/kit'

const steel = '#d5dcea'
const shade = '#a9b4ca'
const blade = '#eef3fb'
const red = '#f0503f'
const blue = '#2f7df0'
const night = '#39406b'
const green = '#3f9a45'
const ginger = '#d9662b'
const ink = '#3a3450'
const coal = '#2f2326'
const leather = '#8a5630'
const orange = '#ff8a2f'
const cream = '#fffaf0'
const teal = '#2fb8a8'
const half = Math.PI / 2
const sides = [-1, 1]

const grip = (s: Sculpt, tone: string, h = 0.34) => s.add('wood', tone, drum(0.06, 0.068, h, 12), { p: [0, -0.16, 0] })
const mane = (s: Sculpt, tone: string) => s.add('cloth', tone, blob(1.09, 0.72, 0.95, 2.4, 24), { p: [0, 0.2, -0.1] })
const collar = (s: Sculpt, kind: 'cloth' | 'metal', tone: string) => s.add(kind, tone, hoop(0.24, 0.092), { p: [0, 0.68, 0.02], r: [half - 0.1, 0, 0] })

const rangerHead = (s: Sculpt) => {
  hood(s, 'cloth', green)
  hoodEdge(s, 'cloth', '#8bd14f')
  s.add('cloth', green, turn([[0.34, 0], [0.26, 0.2], [0.1, 0.42], [0, 0.48]], 20, true), { p: [0, 0.3, -0.26], r: [-1.15, 0, 0] })
  s.add('cloth', ginger, blob(0.56, 0.24, 0.2, 2.3), { p: [-0.14, 0.27, 0.37], r: [0.3, -0.1, 0.35] })
  s.add('cloth', ginger, blob(0.4, 0.22, 0.2, 2.3), { p: [0.24, 0.27, 0.36], r: [0.3, 0.1, -0.5] })
  for (const k of sides) {
    for (const [y, w] of [[-0.3, 0.25], [-0.47, 0.24], [-0.63, 0.21]]) s.add('cloth', ginger, blob(w, 0.22, w), { p: [k * 0.37, y, 0.33] })
    s.add('cloth', '#ffd23d', hoop(0.07, 0.035), { p: [k * 0.37, -0.73, 0.33], r: lying })
    s.add('cloth', ginger, blob(0.14, 0.17, 0.14), { p: [k * 0.37, -0.81, 0.33] })
    for (const [x, y] of [[0.27, -0.09], [0.35, -0.12]]) s.add('skin', '#d98a5e', blob(0.04, 0.04, 0.02, 2, 8), onFace(k * x, y - 0.03, 0.012))
  }
  s.add('leaf', '#c8ef6a', cut('hood leaf', starShape(0.15, 0.06, 2), 0.02, 0.02), { p: [0.37, 0.47, 0.35], r: [-0.3, 0.5, -0.6], s: [1, 1.5, 1] })
}
const rangerBody = (s: Sculpt) => {
  cloak(s, green, '#8bd14f', 1)
  s.add('cloth', green, turn([[0.42, 0], [0.4, 0.05], [0.24, 0.24], [0.15, 0.26]], 22, true), { p: [0, 0.48, 0], s: [0.95, 1, 0.9] })
  s.add('leaf', '#c8ef6a', blob(0.14, 0.14, 0.08), { p: [0, 0.57, 0.33] })
  s.add('wood', c.woodDark, tube([[0.24, 0.5, 0.2], [0, 0.34, 0.33], [-0.24, 0.2, 0.28], [-0.4, 0.08, 0.06]], 0.04, 0.04, 8))
  s.within({ p: [0.2, 0.2, -0.42], r: [0, 0, -0.35] }, () => {
    s.add('wood', c.wood, drum(0.16, 0.13, 0.56, 16, 0.03))
    s.add('wood', c.woodDark, hoop(0.16, 0.03), { p: [0, 0.52, 0], r: lying })
    const arrows: [number, number, string][] = [[-0.06, 0.03, '#ffffff'], [0.06, 0.05, '#ffd23d'], [0, -0.06, red]]
    for (const [x, z, tone] of arrows) {
      s.add('wood', c.wood, drum(0.018, 0.018, 0.4, 6, 0.005), { p: [x, 0.4, z] })
      s.add('cloth', tone, box(0.1, 0.18, 0.03, 0.01), { p: [x, 0.72, z] })
    }
  })
}
const bow = (s: Sculpt) => s.within({ s: 0.8 }, () => {
  s.add('wood', '#a5622e', tube([[0.2, -0.78, 0], [0.02, -0.66, 0], [-0.16, -0.36, 0], [-0.04, 0, 0], [-0.16, 0.36, 0], [0.02, 0.66, 0], [0.2, 0.78, 0]], 0.055, 0.055, 10, 28))
  s.add('cloth', '#8bd14f', drum(0.075, 0.075, 0.24, 12), { p: [-0.05, -0.12, 0] })
  for (const k of sides) s.add('metal', c.gold, blob(0.11, 0.11, 0.11), { p: [0.2, k * 0.78, 0] })
  s.add('cloth', '#fff3d9', drum(0.014, 0.014, 1.54, 6, 0.004), { p: [0.2, -0.77, 0] })
})

const ninjaHead = (s: Sculpt) => {
  hood(s, 'cloth', night, 0.95)
  s.add('cloth', '#454d80', blob(1.18, 0.46, 0.96, 3, 30), { p: [0, -0.31, 0.03] })
  s.add('cloth', red, turn([[0.5, -0.09], [0.54, -0.08], [0.55, 0], [0.54, 0.08], [0.5, 0.09]], 34, true), { p: [0, 0.27, -0.01], s: [1.1, 1, 1] })
  s.add('metal', steel, box(0.38, 0.17, 0.06, 0.03), { p: [0, 0.185, 0.53] })
  s.add('metal', shade, cut('throwing star', starShape(0.06, 0.025, 4), 0.02, 0.01), { p: [0, 0.27, 0.595] })
  s.add('cloth', red, blob(0.17, 0.17, 0.14), { p: [0, 0.27, -0.58] })
  for (const [x, y] of [[-0.14, -0.5], [0.16, -0.38]]) s.add('cloth', red, tube([[0, 0.27, -0.58], [x, 0.1, -0.74], [x * 2, y, -0.72]], 0.05, 0.1, 10))
}
const ninjaBody = (s: Sculpt) => {
  s.add('cloth', '#2b2f55', tube([[-0.26, 0.66, 0.12], [-0.02, 0.44, 0.35], [0.24, 0.2, 0.31]], 0.06, 0.06, 10))
  s.add('cloth', '#2b2f55', tube([[0.26, 0.66, 0.12], [0.02, 0.44, 0.33], [-0.2, 0.22, 0.32]], 0.05, 0.05, 10))
  s.add('cloth', red, turn([[0.35, 0], [0.395, 0.01], [0.4, 0.14], [0.35, 0.15]], 24), { p: [0, 0.18, 0], s: [0.96, 1, 0.9] })
  s.add('cloth', red, box(0.14, 0.34, 0.06, 0.03, 1.2), { p: [0.2, -0.1, 0.36], r: [0.1, 0, 0.12] })
  s.within({ p: [0.02, 0.36, -0.38], r: [0, 0, -0.7] }, () => {
    s.add('wood', '#23284a', box(0.15, 1, 0.11, 0.04), { p: [0, -0.5, 0] })
    s.add('metal', c.gold, box(0.25, 0.06, 0.2, 0.03), { p: [0, 0.5, 0] })
    s.add('cloth', red, drum(0.055, 0.06, 0.34, 10), { p: [0, 0.55, 0] })
  })
}
const ninjaSword = (s: Sculpt) => {
  grip(s, red, 0.36)
  s.add('metal', c.gold, drum(0.15, 0.15, 0.07, 18, 0.02), { p: [0, 0.2, 0] })
  s.add('metal', blade, cut('ninja blade', poly([[-0.06, 0], [0.07, 0], [0.1, 0.5], [0.17, 1.02], [0.01, 0.86], [-0.05, 0.5]]), 0.03, 0.03), { p: [0, 0.27, 0] })
}

const curls: V3[] = [[-0.4, 0.36, 0.1], [-0.2, 0.52, 0.12], [0.06, 0.56, 0.14], [0.3, 0.48, 0.1], [0.46, 0.3, 0.02], [-0.5, 0.16, -0.14], [0.52, 0.1, -0.16], [-0.3, 0.44, -0.24], [0.02, 0.54, -0.2], [0.32, 0.42, -0.26], [-0.34, 0.1, -0.42], [0, 0.22, -0.46], [0.34, 0.1, -0.42]]
const inventorHead = (s: Sculpt) => {
  mane(s, '#3a2420')
  curls.forEach((p, i) => s.add('cloth', i % 2 ? '#3a2420' : '#4a2f28', blob(0.4, 0.38, 0.38), { p }))
  s.within({ p: [0, 0.34, 0], r: [-0.16, 0, 0] }, () => {
    s.add('wood', c.woodDark, turn([[0.52, -0.06], [0.585, -0.05], [0.585, 0.05], [0.52, 0.06]], 30), { s: [1.03, 1, 0.94] })
    for (const k of sides) s.within({ p: [k * 0.2, 0.02, 0.53], r: [0, k * 0.2, 0] }, () => {
      s.add('metal', c.gold, drum(0.2, 0.18, 0.14, 24, 0.04), { p: [0, 0, -0.02], r: lying })
      s.add('skin', '#6fe0ff', blob(0.29, 0.29, 0.12), { p: [0, 0, 0.11] })
      s.add('skin', c.white, blob(0.09, 0.06, 0.03), { p: [-0.05, 0.07, 0.165], r: [0, 0, 0.5] })
    })
  })
}
const inventorBody = (s: Sculpt) => {
  collar(s, 'cloth', c.white)
  s.add('wood', leather, turn([[0.37, -0.03], [0.43, -0.03], [0.43, 0.08], [0.375, 0.3], [0.33, 0.3]], 24), { s: [0.98, 1, 0.92] })
  s.add('wood', leather, box(0.42, 0.34, 0.07, 0.04, 0.88), { p: [0, 0.26, 0.31], r: [-0.14, 0, 0] })
  for (const k of sides) s.add('wood', leather, tube([[k * 0.17, 0.55, 0.29], [k * 0.2, 0.68, 0.14], [k * 0.18, 0.6, -0.24]], 0.045, 0.045, 8))
  s.within({ p: [0, 0.4, 0.37], r: [-0.14, 0, 0] }, () => {
    s.add('metal', c.gold, cut('gear', starShape(0.14, 0.1, 8), 0.04, 0.02))
    s.add('skin', '#6fe0ff', blob(0.12, 0.12, 0.07), { p: [0, 0, 0.04] })
  })
  s.add('metal', '#8fa0bd', box(0.5, 0.56, 0.26, 0.1), { p: [0, 0.12, -0.44] })
  for (const k of sides) s.add('metal', c.gold, drum(0.11, 0.11, 0.62, 16, 0.05), { p: [k * 0.27, 0.12, -0.46] })
  s.add('glow', '#6fe0ff', blob(0.22, 0.22, 0.1), { p: [0, 0.42, -0.58] })
}
const wrench = (s: Sculpt) => {
  s.add('metal', '#e0574a', drum(0.07, 0.085, 0.8, 12), { p: [0, -0.3, 0] })
  s.add('metal', steel, cut('wrench', poly([[-0.1, 0], [0.1, 0], [0.27, 0.16], [0.29, 0.46], [0.12, 0.52], [0.11, 0.28], [-0.11, 0.28], [-0.12, 0.52], [-0.29, 0.46], [-0.27, 0.16]]), 0.1, 0.04), { p: [0, 0.48, 0] })
  s.add('metal', c.gold, hoop(0.085, 0.03), { p: [0, 0.46, 0], r: lying })
}

const brimShape = curvy([-0.86, 0.1], [[-0.5, -0.1], [0, -0.08]], [[0.5, -0.1], [0.86, 0.1]], [[0.56, 0.3], [0.34, 0.42]], [[0, 0.68], [-0.34, 0.42]], [[-0.56, 0.3], [-0.86, 0.1]])
const brim = (depth: number, bevel: number) => cut('pirate brim', brimShape, depth, bevel)
const pirateHead = (s: Sculpt) => {
  mane(s, coal)
  for (const k of sides) s.add('cloth', coal, blob(0.26, 0.56, 0.42, 2.3), { p: [k * 0.46, -0.14, -0.24] })
  s.add('cloth', coal, blob(0.8, 0.5, 0.34, 2.4), { p: [0, -0.24, -0.34] })
  s.add('cloth', coal, blob(0.15, 0.13, 0.12), { p: [0, -0.37, 0.31], r: [0.5, 0, 0] })
  s.add('metal', c.gold, hoop(0.075, 0.028), { p: [0.56, -0.25, 0.06], r: [0, 0.5, 0] })
  s.within({ p: [0, 0.35, -0.02], r: [-0.08, 0, 0] }, () => {
    s.add('cloth', ink, turn([[0.54, 0], [0.52, 0.2], [0.4, 0.4], [0, 0.46]], 26, true))
    s.add('cloth', c.gold, brim(0.04, 0.05), { p: [0, 0.03, 0.47], r: [-0.12, 0, 0] })
    s.add('cloth', ink, brim(0.06, 0.04), { p: [0, 0.045, 0.52], r: [-0.12, 0, 0], s: [0.9, 0.88, 1] })
    s.add('cloth', ink, brim(0.06, 0.04), { p: [0, 0.03, -0.46], r: [0.12, 0, 0] })
    for (const k of sides) s.add('cloth', ink, blob(0.44, 0.13, 0.98, 2.4), { p: [k * 0.56, 0.06, 0], r: [0, 0, k * 0.35] })
    s.add('skin', c.white, blob(0.25, 0.22, 0.1), { p: [0, 0.27, 0.565] })
    s.add('skin', c.white, box(0.14, 0.1, 0.08, 0.03), { p: [0, 0.13, 0.55] })
    for (const k of sides) s.add('skin', ink, blob(0.065, 0.075, 0.05, 2, 10), { p: [k * 0.058, 0.27, 0.61] })
    s.add('cloth', c.white, blob(0.18, 0.66, 0.26, 2.1), { p: [0.52, 0.5, -0.06], r: [-0.3, 0, -0.55] })
    s.add('cloth', c.white, blob(0.16, 0.34, 0.22), { p: [0.76, 0.7, -0.18], r: [-0.2, 0, -1.4] })
  })
}
const pirateBody = (s: Sculpt, color: string) => {
  s.add('cloth', cream, box(0.34, 0.5, 0.08, 0.04, 0.9), { p: [0, 0.16, 0.35], r: [-0.14, 0, 0] })
  for (const y of [0.34, 0.45, 0.56]) s.add('cloth', '#3f74d8', box(0.33, 0.05, 0.05, 0.02), { p: [0, y, 0.375 - (y - 0.3) * 0.16], r: [-0.14, 0, 0] })
  for (const k of sides) {
    s.add('cloth', c.gold, tube([[k * 0.2, 0.06, 0.36], [k * 0.2, 0.36, 0.34], [k * 0.15, 0.64, 0.24]], 0.035, 0.035, 8))
    s.add('metal', c.gold, blob(0.07, 0.07, 0.05), { p: [k * 0.27, 0.42, 0.29] })
    s.add('metal', c.gold, turn([[0.17, 0], [0.17, 0.04], [0.1, 0.09], [0, 0.1]], 16, true), { p: [k * 0.36, 0.62, 0], r: [0, 0, -k * 0.4] })
  }
  s.add('cloth', c.white, blob(0.3, 0.16, 0.14), { p: [0, 0.66, 0.28] })
  s.add('cloth', color, turn([[0.38, 0.02], [0.46, -0.24], [0.43, -0.24], [0.36, 0]], 26), { p: [0, 0.02, -0.07], s: [1, 1, 0.9] })
}
const cutlass = (s: Sculpt) => {
  grip(s, '#3b2a24')
  s.add('metal', c.gold, hoop(0.19, 0.035, Math.PI), { r: [0, 0, half] })
  s.add('metal', c.gold, box(0.4, 0.09, 0.15, 0.04), { p: [0, 0.17, 0] })
  s.add('metal', blade, cut('cutlass', curvy([-0.08, 0], [[-0.2, 0.5], [0.16, 0.96]], [[0.22, 0.5], [0.1, 0]]), 0.03, 0.035), { p: [0, 0.27, 0] })
}

const plume: [V3[], number][] = [
  [[[0, 0.58, -0.02], [0, 0.86, 0.1], [0, 0.98, -0.08], [0, 0.92, -0.3]], 0.13],
  [[[0, 0.6, -0.06], [0.07, 0.92, -0.06], [0.1, 0.96, -0.34], [0.08, 0.76, -0.58]], 0.13],
  [[[0, 0.6, -0.06], [-0.07, 0.9, -0.1], [-0.1, 0.92, -0.38], [-0.08, 0.7, -0.62]], 0.13],
  [[[0, 0.6, -0.08], [0, 0.94, -0.16], [0, 0.88, -0.52], [0, 0.56, -0.76]], 0.14],
  [[[0, 0.58, -0.08], [0, 0.78, -0.24], [0, 0.66, -0.56], [0, 0.36, -0.7]], 0.13]
]
const cloak = (s: Sculpt, tone: string, edge: string, wide: number) => s.within({ s: [wide, 1, 1] }, () => {
  s.add('cloth', tone, drape(0, 0.9, 0.018))
  s.add('cloth', edge, drape(0.88, 1, 0.024))
})
const knightHead = (s: Sculpt) => {
  hood(s, 'metal', steel, 0.88)
  hoodEdge(s, 'metal', c.gold, 0.055)
  for (const k of sides) s.add('metal', c.gold, drum(0.12, 0.12, 0.09, 18, 0.03), { p: [k * 0.54, 0.1, -0.03], r: [0, 0, -k * half] })
  s.add('metal', c.gold, drum(0.07, 0.1, 0.16, 14), { p: [0, 0.55, -0.05] })
  plume.forEach(([path, r], i) => s.add('cloth', i % 2 ? '#d93a2e' : red, lock(path, r)))
  s.add('metal', c.gold, tube(Array.from({ length: 12 }, (_, i): V3 => [0, 0.03 + Math.cos(i * 0.21 - 0.75) * 0.575, -0.03 - Math.sin(i * 0.21 - 0.75) * 0.56]), 0.035, 0.035, 10, 30))
  for (const k of sides) {
    s.add('metal', steel, blob(0.11, 0.11, 0.06), { p: [k * 0.625, 0.1, -0.03], r: [0, half, 0] })
    for (const [x, y, z] of [[0.53, 0.3, 0.14], [0.585, 0.02, 0.17], [0.56, -0.26, 0.15]]) s.add('metal', c.gold, blob(0.05, 0.05, 0.05), { p: [k * x, y, z] })
  }
}
const knightBody = (s: Sculpt) => {
  for (const k of sides) {
    s.add('metal', steel, turn([[0.25, 0], [0.24, 0.1], [0.14, 0.2], [0, 0.22]], 18, true), { p: [k * 0.38, 0.49, 0], r: [0, 0, -k * 0.35] })
    s.add('metal', c.gold, hoop(0.24, 0.03), { p: [k * 0.38, 0.49, 0], r: [half, k * 0.35, 0] })
  }
  collar(s, 'metal', steel)
  s.add('metal', c.gold, cut('knight star', starShape(0.15, 0.075), 0.05, 0.025), { p: [0, 0.47, 0.335], r: [-0.25, 0, 0] })
  cloak(s, red, c.gold, 1.15)
  const [x, y, z] = fall(0, 0.5)
  s.add('cloth', c.gold, cut('knight back star', starShape(0.17, 0.08), 0.02, 0.018), { p: [x, y, z - 0.03], r: [0.33, 0, 0] })
  s.add('cloth', c.gold, turn([[0.4, -0.035], [0.42, -0.03], [0.42, 0.005], [0.4, 0.01]], 24), { s: [1.08, 1, 0.955] })
}
const knightSword = (s: Sculpt) => {
  grip(s, '#7a3f22')
  s.add('metal', c.gold, blob(0.17, 0.17, 0.17), { p: [0, -0.2, 0] })
  s.add('metal', c.gold, box(0.5, 0.12, 0.16, 0.05), { p: [0, 0.17, 0] })
  s.add('metal', blade, cut('knight blade', poly([[-0.1, 0], [0.1, 0], [0.1, 0.82], [0, 1.02], [-0.1, 0.82]]), 0.04, 0.035), { p: [0, 0.27, 0] })
  s.add('metal', shade, chip(0.045, 0.66, 0.1, 0.02), { p: [0, 0.64, 0] })
}
const shieldShape = poly([
  ...Array.from({ length: 33 }, (_, i): [number, number] => {
    const x = i / 16 - 1
    return [x * 0.8, -1.05 * Math.sqrt(Math.max(0, 1 - Math.abs(x) ** 1.7))]
  }),
  [0.8, 0.7], [0, 0.86], [-0.8, 0.7]
])
const shield = (s: Sculpt) => s.within({ p: [0.24, -0.34, 0.24], r: [0, 0.35, 0], s: 0.42 }, () => {
  s.add('metal', c.gold, cut('shield edge', shieldShape, 0.16, 0.1))
  s.add('roof', blue, cut('shield face', shieldShape, 0.1, 0.05), { p: [0, 0, 0.15], s: [0.84, 0.84, 1] })
  s.add('metal', '#ffe27a', cut('shield star', starShape(0.46, 0.22), 0.08, 0.05), { p: [0, -0.05, 0.25] })
})

const foxHead = (s: Sculpt) => {
  hood(s, 'cloth', orange, 0.98)
  hoodEdge(s, 'cloth', cream, 0.075)
  for (const k of sides) {
    s.within({ p: [k * 0.34, 0.42, -0.04], r: [-0.08, k * 0.2, -k * 0.34] }, () => {
      s.add('cloth', orange, turn([[0.23, 0], [0.2, 0.16], [0.1, 0.36], [0, 0.46]], 16, true), { s: [1, 1, 0.55] })
      s.add('cloth', cream, turn([[0.14, 0], [0.12, 0.1], [0.05, 0.22], [0, 0.28]], 14, true), { p: [0, 0.06, 0.09], s: [1, 1, 0.4] })
      s.add('cloth', '#5a3326', turn([[0.125, 0], [0.07, 0.11], [0, 0.16]], 14, true), { p: [0, 0.32, 0], s: [1, 1, 0.62] })
    })
    s.add('skin', '#33201c', blob(0.1, 0.12, 0.06), { p: [k * 0.16, 0.53, 0.25], r: [-0.8, 0, 0] })
  }
  s.add('skin', '#33201c', blob(0.12, 0.09, 0.09), { p: [0, 0.49, 0.42] })
  s.add('cloth', '#7b4526', blob(0.5, 0.16, 0.16, 2.3), { p: [-0.08, 0.29, 0.38], r: [0.3, -0.1, 0.25] })
}
const tail: [V3, number][] = [[[0, 0.08, -0.38], 0.24], [[0.08, 0.08, -0.56], 0.34], [[0.2, 0.2, -0.7], 0.43], [[0.3, 0.4, -0.74], 0.46], [[0.34, 0.6, -0.7], 0.4]]
const foxBody = (s: Sculpt) => {
  s.add('cloth', cream, blob(0.5, 0.56, 0.2, 2.2), { p: [0, 0.34, 0.27], r: [-0.12, 0, 0] })
  collar(s, 'cloth', teal)
  s.add('cloth', teal, box(0.16, 0.36, 0.07, 0.03, 1.2), { p: [0.17, 0.3, 0.36], r: [-0.1, 0, 0.1] })
  for (const [p, size] of tail) s.add('cloth', orange, blob(size, size, size), { p })
  s.add('cloth', cream, turn([[0.19, 0], [0.16, 0.14], [0.06, 0.3], [0, 0.34]], 16, true), { p: [0.34, 0.66, -0.69], r: [0.25, 0, 0.1] })
}
const glowStaff = (s: Sculpt) => {
  s.add('wood', '#a5622e', tube([[0, -0.52, 0], [0.03, -0.2, 0], [-0.02, 0.3, 0], [0.02, 0.77, 0]], 0.06, 0.07, 10, 16))
  s.add('wood', '#a5622e', hoop(0.17, 0.05, Math.PI * 1.5), { p: [0.02, 0.92, 0], r: [0, 0, 0.2 - half] })
  s.add('glow', c.glow, blob(0.2, 0.2, 0.2), { p: [0.02, 0.92, 0] })
  s.add('leaf', c.leaf, blob(0.1, 0.24, 0.05), { p: [0.13, 0.62, 0.03], r: [0, 0, -0.9] })
}

export const mainCharacters: MainCharacters = {
  ranger: { color: '#4faa3c', skin: '#f6bd92', hair: ginger, legs: '#8a6a48', boot: '#7a4526', eyes: '#3f8f4f', hooded: true, wide: 0.9, tall: 2.3, head: rangerHead, body: rangerBody, tool: bow, hold: [0.8, 0.35, 1.15] },
  ninja: { color: night, skin: '#f3b98a', hair: '#2b2f4f', legs: '#2f3559', boot: '#23284a', glove: '#23284a', eyes: '#3d6fd0', hooded: true, wide: 0.95, tall: 2.25, head: ninjaHead, body: ninjaBody, tool: ninjaSword },
  inventor: { color: '#f4a62a', skin: '#a86a44', hair: '#3a2420', legs: '#4d6a9c', boot: '#7a4526', glove: c.woodDark, eyes: '#8a5230', mouth: 'grin', wide: 0.98, tall: 2.35, head: inventorHead, body: inventorBody, tool: wrench },
  pirate: { color: '#d8402f', skin: '#dc9a68', hair: coal, legs: '#454a66', boot: '#3b2a24', eyes: '#2f8f9a', mouth: 'smirk', wide: 1.05, tall: 2.65, head: pirateHead, body: pirateBody, tool: cutlass },
  knight: { color: blue, skin: '#f3b98a', hair: '#7b4526', legs: '#9aa6bf', boot: '#8e9ab4', glove: steel, eyes: '#2f74d0', mouth: 'grin', hooded: true, wide: 1.08, tall: 2.7, head: knightHead, body: knightBody, tool: knightSword, left: shield },
  fox: { color: orange, skin: '#f8c9a4', hair: '#7b4526', legs: orange, boot: '#5a3326', glove: '#5a3326', eyes: '#a8622a', hooded: true, wide: 1.02, tall: 2.5, head: foxHead, body: foxBody, tool: glowStaff, hold: [0.72, 0.42, 0.6] }
}
