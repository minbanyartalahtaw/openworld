import { type AgentDesigns, type Sculpt, type V3, barrel, blob, bloom, box, chip, cut, door, drum, eyes, hoop, lying, mix, palette as c, pane, poly, puff, ring, starShape, tube, turn } from '../renderer/src/world/style/village/kit'

const denim = '#4f77b5'
const clay = '#d97b4c'
const cream = '#fffaf0'
const suit = '#f1f0f6'

const carrot = (s: Sculpt, p: V3, size = 1) => s.within({ p, s: size }, () => {
  s.add('skin', '#ff8a2a', turn([[0, -0.2], [0.04, -0.12], [0.075, 0.04], [0, 0.07]], 10, true))
  for (const k of [-1, 0, 1]) s.add('leaf', '#5eb534', blob(0.05, 0.2, 0.05, 2, 8), { p: [k * 0.045, 0.14, 0], r: [0, 0, -k * 0.45] })
})

const gardenerHead = (s: Sculpt, color: string) => {
  for (const k of [-1, 1]) {
    for (const [y, size] of [[-0.12, 0.26], [-0.3, 0.24], [-0.46, 0.2]]) s.add('cloth', '#b5532a', blob(size, 0.24, size), { p: [k * 0.53, y, 0.1] })
    s.add('cloth', color, hoop(0.075, 0.04), { p: [k * 0.53, -0.55, 0.1], r: lying })
    s.add('cloth', '#b5532a', blob(0.15, 0.18, 0.15), { p: [k * 0.53, -0.64, 0.1] })
  }
  s.within({ p: [0, 0.37, -0.04], r: [-0.14, 0, 0] }, () => {
    s.add('straw', c.straw, turn([[0.46, 0.05], [0.8, -0.05], [0.92, 0], [0.84, 0.06], [0.5, 0.13], [0.46, 0.38], [0.3, 0.52], [0, 0.54]], 30, true))
    s.add('straw', '#d99f2e', hoop(0.88, 0.04), { p: [0, 0.01, 0], r: lying })
    s.add('cloth', color, hoop(0.49, 0.065), { p: [0, 0.18, 0], r: lying })
    s.within({ p: [0.3, 0.24, 0.42], r: [1.25, 0, -0.35], s: 1.5 }, () => bloom(s, '#ffffff'))
    s.within({ p: [0.48, 0.2, 0.24], r: [1.2, 0, -0.9], s: 1.1 }, () => bloom(s, '#ff7f8e'))
  })
}
const gardenerBody = (s: Sculpt) => {
  s.add('cloth', denim, turn([[0.36, -0.03], [0.425, -0.03], [0.43, 0.08], [0.375, 0.24], [0.34, 0.25]], 24), { s: [1, 1, 0.92] })
  s.add('cloth', denim, box(0.44, 0.34, 0.08, 0.05, 0.86), { p: [0, 0.22, 0.31], r: [-0.12, 0, 0] })
  for (const k of [-1, 1]) {
    s.add('cloth', denim, tube([[k * 0.17, 0.52, 0.31], [k * 0.2, 0.68, 0.16], [k * 0.18, 0.62, -0.24]], 0.045, 0.045, 8))
    s.add('metal', c.gold, blob(0.08, 0.08, 0.05, 2, 10), { p: [k * 0.16, 0.51, 0.34] })
  }
  carrot(s, [0.04, 0.42, 0.35], 0.9)
  s.add('cloth', mix(denim, '#ffffff', 0.22), box(0.26, 0.17, 0.06, 0.03), { p: [0, 0.24, 0.35], r: [-0.1, 0, 0] })
}
const wateringCan = (s: Sculpt, color: string) => {
  s.add('metal', color, drum(0.21, 0.27, 0.42, 20), { p: [-0.02, 0.06, 0.1] })
  s.add('metal', c.gold, hoop(0.22, 0.03), { p: [-0.02, 0.47, 0.1], r: lying })
  s.add('metal', color, tube([[-0.2, 0.14, 0.1], [-0.42, 0.3, 0.1], [-0.56, 0.58, 0.1]], 0.075, 0.045, 10))
  s.add('metal', c.gold, drum(0.13, 0.05, 0.12, 14, 0.02), { p: [-0.55, 0.55, 0.1], r: [0, 0, 0.55] })
  s.add('metal', c.gold, tube([[0.18, 0.44, 0.1], [0.34, 0.5, 0.1], [0.36, 0.22, 0.1], [0.23, 0.1, 0.1]], 0.04, 0.04, 8))
  s.add('metal', c.gold, hoop(0.2, 0.035, Math.PI), { p: [-0.02, 0.47, 0.1] })
  s.add('skin', c.white, blob(0.12, 0.12, 0.05), { p: [-0.02, 0.25, 0.34] })
}
const flowerpot = (s: Sculpt, color: string) => {
  s.add('stone', c.stoneDark, drum(1.4, 1.5, 0.16, 28, 0.06))
  ring(16, 1.38, (x, z, a) => s.add('stone', c.stone, chip(0.5, 0.2, 0.3, 0.08), { p: [x, 0.1, z], r: [0, a, 0], vary: 0.2 }))
  s.add('plaster', clay, turn([[0, 0], [1.06, 0], [1.14, 0.06], [1.42, 1.56], [1.42, 1.62], [0, 1.62]], 36), { p: [0, 0.14, 0] })
  s.add('plaster', '#ea9565', turn([[1.36, 0], [1.54, 0], [1.62, 0.06], [1.65, 0.42], [1.59, 0.48], [1.36, 0.48]], 36), { p: [0, 1.68, 0] })
  s.add('wood', '#6b4128', drum(1.46, 1.46, 0.12, 30), { p: [0, 1.98, 0] })
  ring(18, 1.64, (x, z, a, i) => s.add('skin', i % 2 ? '#fff3d9' : color, blob(0.24, 0.24, 0.12, 2, 12), { p: [x, 1.93, z], r: [0, a, 0] }))
  s.within({ p: [0, 0.1, 1.18], r: [0.18, 0, 0] }, () => door(s, 1, color))
  for (const a of [-1.05, 1.05]) s.within({ r: [0, a, 0] }, () => s.within({ p: [0, 0.78, 1.26], r: [0.18, 0, 0] }, () => pane(s, 0.44, 0.5)))
  ring(9, 1.02, (x, z, _, i) => s.add('leaf', i % 2 ? '#6cc02f' : '#58ab30', puff(0.38 + (i % 3) * 0.07, i + 1), { p: [x, 2.22, z] }))
  ;['#ffd23d', '#ffffff', '#ff7f8e', '#ffd23d', '#ffffff'].forEach((tone, i) => s.within({ p: [Math.sin(i * 1.1 - 2.2) * 1.18, 2.42, Math.cos(i * 1.1 - 2.2) * 1.18], r: [0.7, i * 1.1 - 2.2, 0], s: 1.9 }, () => bloom(s, tone)))
  s.add('leaf', '#4ea32c', tube([[0, 1.9, 0], [0.1, 2.6, 0], [0, 3.5, -0.05]], 0.14, 0.1, 12, 14))
  for (const k of [-1, 1]) s.add('leaf', '#7bcc3a', blob(0.86, 0.12, 0.44, 2, 18), { p: [k * 0.5, 2.92 + k * 0.1, 0.02], r: [0, 0, k * 0.5] })
  s.within({ p: [0, 3.55, 0.02], r: [-0.22, 0, 0] }, () => {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      s.add('skin', i % 2 ? mix(color, '#ffffff', 0.18) : color, blob(0.36, 0.72, 0.16, 2, 16), { p: [Math.cos(a) * 0.62, Math.sin(a) * 0.62, i % 2 ? 0 : 0.05], r: [0, 0, a - Math.PI / 2] })
    }
    s.add('skin', '#ffc42b', blob(0.94, 0.94, 0.34, 2.2, 24), { p: [0, 0, 0.09] })
    eyes(s, 0.17, 0.08, 0.26, 0.09)
    s.add('skin', c.ink, hoop(0.13, 0.022, Math.PI), { p: [0, -0.06, 0.27], r: [0, 0, Math.PI] })
  })
  s.within({ p: [-1.5, 0, 1.25], r: [0, 0.35, 0] }, () => {
    s.add('wood', c.wood, box(0.85, 0.2, 0.55, 0.05))
    s.add('wood', '#6b4128', box(0.74, 0.06, 0.44, 0.02), { p: [0, 0.18, 0] })
    for (const x of [-0.24, 0, 0.24]) carrot(s, [x, 0.27, 0], 1.25)
  })
}

const bakerHead = (s: Sculpt, color: string) => {
  s.within({ p: [0, 0.34, -0.05], r: [-0.08, 0, 0.05] }, () => {
    s.add('cloth', cream, drum(0.5, 0.51, 0.34, 28, 0.04))
    s.add('cloth', color, hoop(0.5, 0.065), { p: [0, 0.09, 0], r: lying })
    ring(7, 0.31, (x, z) => s.add('cloth', cream, blob(0.54, 0.5, 0.54), { p: [x, 0.5, z] }))
    s.add('cloth', '#ffffff', blob(0.74, 0.5, 0.74), { p: [0, 0.68, 0] })
  })
  for (const k of [-1, 1]) {
    s.add('cloth', '#40241c', tube([[0, 0, 0], [k * 0.14, -0.04, 0.02], [k * 0.27, 0.01, -0.05], [k * 0.31, 0.09, -0.07]], 0.075, 0.02, 10), { p: [0, -0.15, 0.46] })
    s.add('cloth', '#40241c', blob(0.16, 0.4, 0.3), { p: [k * 0.49, 0.06, 0.02] })
  }
}
const bakerBody = (s: Sculpt, color: string) => {
  s.add('cloth', cream, turn([[0.37, -0.05], [0.44, -0.05], [0.43, 0.1], [0.4, 0.21], [0.36, 0.21]], 24), { s: [1.12, 1, 1.02] })
  s.add('cloth', cream, box(0.5, 0.48, 0.08, 0.05, 0.9), { p: [0, 0.17, 0.35], r: [-0.14, 0, 0] })
  for (const k of [-1, 1]) for (const y of [0.32, 0.45, 0.57]) s.add('skin', mix(color, '#3a1630', 0.15), blob(0.07, 0.07, 0.05, 2, 10), { p: [k * 0.11, y, 0.41 - (y - 0.3) * 0.16] })
  s.add('cloth', cream, hoop(0.22, 0.075), { p: [0, 0.69, 0.02], r: [Math.PI / 2 - 0.1, 0, 0] })
  s.add('cloth', '#f0503f', blob(0.16, 0.14, 0.1), { p: [0, 0.62, 0.31] })
}
const rollingPin = (s: Sculpt, color: string) => {
  for (const [y, h] of [[-0.18, 0.32], [0.94, 0.3]]) s.add('wood', color, drum(0.065, 0.065, h, 12, 0.03), { p: [0, y, 0] })
  s.add('wood', '#e3b273', drum(0.16, 0.16, 0.84, 18, 0.04), { p: [0, 0.12, 0] })
  for (const y of [0.2, 0.88]) s.add('wood', c.wood, hoop(0.158, 0.018), { p: [0, y, 0], r: lying })
}
const swirl = (s: Sculpt, p: V3, size: number) => s.add('skin', '#ffffff', turn([[0.17, 0], [0.19, 0.07], [0.12, 0.13], [0.14, 0.18], [0.06, 0.25], [0, 0.34]], 14, true), { p, s: size })
const layer = (s: Sculpt, y: number, r: number, h: number, sponge: string, icing: string, drops: number) => {
  s.add('plaster', sponge, drum(r, r, h, 36, 0.05), { p: [0, y, 0] })
  s.add('skin', '#fff6e2', hoop(r - 0.01, 0.055), { p: [0, y + h * 0.42, 0], r: lying })
  s.add('skin', icing, drum(r - 0.02, r + 0.07, 0.22, 36, 0.09), { p: [0, y + h - 0.08, 0] })
  ring(drops, r + 0.01, (x, z, _, i) => s.add('skin', icing, blob(0.32, 0.4 + ((i * 7) % 5) * 0.09, 0.2, 2.2, 12), { p: [x, y + h - 0.06, z], r: [0, (i / drops) * Math.PI * 2, 0] }))
}
const cake = (s: Sculpt, color: string) => {
  const icing = mix(color, '#ffffff', 0.12)
  s.add('stone', cream, drum(1.72, 1.5, 0.16, 36, 0.05))
  s.add('metal', c.gold, hoop(1.68, 0.045), { p: [0, 0.14, 0], r: lying })
  layer(s, 0.14, 1.38, 1.62, '#f3c983', icing, 17)
  layer(s, 1.86, 0.92, 0.98, '#f9dca6', icing, 12)
  s.within({ p: [0, 0.1, 1.36] }, () => door(s, 1, mix(color, c.woodDark, 0.25)))
  for (const a of [-1, 1]) s.within({ r: [0, a, 0] }, () => s.within({ p: [0, 0.68, 1.36] }, () => pane(s, 0.42, 0.46)))
  s.add('metal', c.gold, hoop(0.25, 0.055), { p: [0, 2.28, 0.95] })
  s.add('glow', c.glow, drum(0.24, 0.24, 0.08, 20, 0.01), { p: [0, 2.28, 0.88], r: lying })
  ring(11, 1.17, (x, z) => swirl(s, [x, 1.88, z], 0.95))
  ring(5, 0.62, (x, z, _, i) => {
    s.add('skin', ['#4cc3ff', '#ffd23d', '#7bd633', '#ff7f8e', '#b98aff'][i], drum(0.065, 0.065, 0.5, 12, 0.02), { p: [x, 2.92, z] })
    s.add('glow', c.glow, blob(0.13, 0.22, 0.13, 2, 10), { p: [x, 3.53, z] })
  })
  s.add('skin', '#ffffff', drum(0.3, 0.44, 0.2, 20, 0.08), { p: [0, 2.94, 0] })
  s.add('skin', '#e23645', blob(0.62, 0.58, 0.62, 2.1), { p: [0, 3.36, 0] })
  s.add('skin', '#ff9aa2', blob(0.12, 0.16, 0.08), { p: [-0.16, 3.47, 0.23], r: [0, -0.5, 0.4] })
  s.add('leaf', '#4ea32c', tube([[0, 3.6, 0], [0.06, 3.8, 0], [0.22, 3.96, 0]], 0.03, 0.03, 8))
  s.add('leaf', '#7bcc3a', blob(0.34, 0.07, 0.18, 2, 12), { p: [0.36, 3.94, 0], r: [0, 0, -0.25] })
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4
    s.add('skin', ['#4cc3ff', '#ffd23d', '#ffffff', '#7bd633'][i % 4], chip(0.13, 0.05, 0.05, 0.02), { p: [Math.sin(a) * 1.41, 0.72 + ((i * 5) % 7) * 0.1, Math.cos(a) * 1.41], r: [0, a, i] })
  }
  s.within({ p: [-1.5, 0, 1.2], s: 0.85 }, () => {
    barrel(s)
    for (const [x, z, tilt] of [[-0.1, 0.02, 0.2], [0.1, 0.08, -0.16], [0.02, -0.12, -0.04]]) s.add('straw', '#e0a04a', blob(0.2, 0.95, 0.2, 2.3, 12), { p: [x, 0.92, z], r: [z, 0, tilt] })
  })
}

const astronautHead = (s: Sculpt, color: string) => {
  s.add('plaster', suit, blob(1.36, 1.24, 1.06, 2.4, 28), { p: [0, 0.03, -0.2] })
  s.add('metal', c.gold, hoop(0.56, 0.075), { p: [0, 0.02, 0.26], s: [1.04, 0.96, 1] })
  s.add('plaster', color, blob(0.24, 1.26, 1.1, 2.4, 20), { p: [0, 0.05, -0.21] })
  for (const k of [-1, 1]) {
    s.add('metal', color, drum(0.2, 0.22, 0.14, 18), { p: [k * 0.62, 0.02, -0.12], r: [0, 0, -k * Math.PI / 2] })
    s.add('metal', c.gold, blob(0.14, 0.14, 0.14), { p: [k * 0.77, 0.02, -0.12] })
  }
  s.add('metal', '#cfd6e4', tube([[0.77, 0.06, -0.12], [0.79, 0.4, -0.12], [0.76, 0.72, -0.14]], 0.028, 0.02, 8))
  s.add('glow', '#ff7a5e', blob(0.15, 0.15, 0.15), { p: [0.76, 0.78, -0.14] })
}
const astronautBody = (s: Sculpt, color: string) => {
  s.add('plaster', suit, hoop(0.27, 0.1), { p: [0, 0.68, 0], r: lying })
  s.add('plaster', suit, box(0.44, 0.3, 0.12, 0.05), { p: [0, 0.31, 0.29], r: [-0.12, 0, 0] })
  ;['#f0503f', '#ffd23d', '#7bd633'].forEach((tone, i) => s.add('glow', tone, blob(0.08, 0.08, 0.05, 2, 10), { p: [-0.12 + i * 0.12, 0.52, 0.35] }))
  s.add('skin', '#4cc3ff', chip(0.28, 0.09, 0.04, 0.015), { p: [0, 0.4, 0.37], r: [-0.12, 0, 0] })
  s.add('plaster', suit, box(0.62, 0.7, 0.28, 0.1), { p: [0, 0.06, -0.45] })
  for (const k of [-1, 1]) {
    s.add('metal', '#cfd6e4', drum(0.12, 0.12, 0.62, 14, 0.05), { p: [k * 0.17, 0.12, -0.62] })
    s.add('plaster', color, tube([[k * 0.24, 0.62, -0.4], [k * 0.34, 0.66, 0.1], [k * 0.2, 0.44, 0.34]], 0.04, 0.04, 8))
  }
}
const starFlag = (s: Sculpt, color: string) => {
  s.add('metal', '#cfd6e4', drum(0.045, 0.045, 1.95, 10), { p: [0, -0.75, 0] })
  s.add('metal', c.gold, blob(0.15, 0.15, 0.15), { p: [0, 1.24, 0] })
  s.add('cloth', color, cut('spaceflag', poly([[0, 0], [-0.85, 0.05], [-0.72, -0.24], [-0.85, -0.54], [0, -0.56]]), 0.04, 0.02), { p: [0, 1.12, 0] })
  for (const k of [-1, 1]) s.add('metal', '#fff3c4', cut('spacestar', starShape(0.17, 0.08), 0.02, 0.01), { p: [-0.36, 0.86, k * 0.045] })
}
const rocket = (s: Sculpt, color: string) => {
  s.add('stone', c.stoneDark, drum(1.66, 1.72, 0.16, 32, 0.05))
  ring(12, 1.5, (x, z, a, i) => s.add('stone', i % 2 ? '#ffd23d' : '#55506a', chip(0.56, 0.06, 0.2, 0.02), { p: [x, 0.17, z], r: [0, a, 0] }))
  s.add('metal', '#6f7a96', turn([[0.86, 0.12], [0.66, 0.42], [0.6, 0.5]], 24))
  s.add('plaster', suit, turn([[0, 0], [0.78, 0], [0.98, 0.3], [1.12, 0.95], [1.1, 1.7], [0.93, 2.45], [0.76, 2.86], [0, 2.86]], 34, true), { p: [0, 0.34, 0] })
  s.add('roof', color, turn([[0.8, 0], [0.72, 0.28], [0.52, 0.72], [0.24, 1.14], [0, 1.36]], 32, true), { p: [0, 3.14, 0] })
  s.add('metal', c.gold, hoop(0.79, 0.07), { p: [0, 3.15, 0], r: lying })
  s.add('metal', c.gold, hoop(1.115, 0.055), { p: [0, 1.86, 0], r: lying })
  s.add('metal', '#cfd6e4', drum(0.03, 0.05, 0.4, 10), { p: [0, 4.42, 0] })
  s.add('glow', '#ff7a5e', blob(0.2, 0.2, 0.2), { p: [0, 4.88, 0] })
  for (const a of [0.8, 2.34, 3.94, 5.48]) s.within({ r: [0, a - Math.PI / 2, 0] }, () => {
    s.add('roof', color, cut('fin', poly([[0.8, 1.5], [1.32, 0.95], [1.62, 0], [1.3, 0], [0.85, 0.4]]), 0.12, 0.05), { p: [0, 0.18, 0] })
    s.add('metal', c.gold, blob(0.26, 0.2, 0.26), { p: [1.45, 0.24, 0] })
  })
  s.within({ p: [0, 0.34, 1.02], r: [0.08, 0, 0] }, () => door(s, 0.95, color))
  s.add('metal', '#cfd6e4', box(1.02, 0.3, 0.42, 0.06), { p: [0, 0.1, 1.42] })
  s.add('metal', '#aeb8cc', box(1.02, 0.16, 0.34, 0.05), { p: [0, 0.08, 1.72] })
  s.within({ p: [0, 2.44, 0.98], r: [-0.18, 0, 0] }, () => {
    s.add('metal', c.gold, hoop(0.3, 0.075))
    s.add('glow', c.glow, drum(0.29, 0.29, 0.1, 22, 0.02), { p: [0, 0, -0.06], r: lying })
    s.add('skin', c.white, chip(0.07, 0.24, 0.02, 0.01), { p: [-0.1, 0.07, 0.05], r: [0, 0, -0.6] })
  })
  for (const k of [-1, 1]) s.within({ r: [0, k * 1.35, 0] }, () => {
    s.add('metal', c.gold, hoop(0.22, 0.06), { p: [0, 1.4, 1.12] })
    s.add('glow', c.glow, drum(0.21, 0.21, 0.08, 20, 0.02), { p: [0, 1.4, 1.06], r: lying })
  })
  s.within({ p: [-1.55, 0, 1.2], r: [0, 0.5, 0] }, () => {
    s.add('metal', '#8b93aa', drum(0.07, 0.24, 0.6, 14))
    s.within({ p: [0, 0.76, 0], r: [0.85, 0, 0] }, () => {
      s.add('plaster', suit, turn([[0, -0.1], [0.2, -0.05], [0.4, 0.13], [0.42, 0.17], [0.36, 0.14], [0.18, 0.01], [0, -0.02]], 24, true))
      s.add('metal', c.gold, drum(0.02, 0.02, 0.32, 8, 0.01))
      s.add('skin', color, blob(0.13, 0.13, 0.13), { p: [0, 0.34, 0] })
    })
  })
}

export const agentDesigns: AgentDesigns = {
  gardener: { skin: '#f3b98a', hair: '#b5532a', wide: 1, tall: 2.4, roof: 4.7, head: gardenerHead, body: gardenerBody, tool: wateringCan, hold: [0.66, 0.3, 0.7], house: flowerpot },
  baker: { skin: '#c98254', hair: '#40241c', wide: 1.15, tall: 2.65, roof: 4.3, head: bakerHead, body: bakerBody, tool: rollingPin, house: cake },
  astronaut: { skin: '#9a603c', hair: '#2d1f22', wide: 1.05, tall: 2.45, roof: 5.2, head: astronautHead, body: astronautBody, tool: starFlag, hold: [0.72, 0.42, 0.5], house: rocket }
}
