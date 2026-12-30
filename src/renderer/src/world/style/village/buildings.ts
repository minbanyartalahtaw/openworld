import { agentDesigns } from '../../../../../items/agent-design'
import { isDesign } from '../../../../../shared/shop'
import type { FreeKind } from '../../../../../shared/town'
import { carry } from './dress'
import { barrel, crate, drawEmblem, flowers } from './props'
import { type Sculpt, type V3, blob, box, cut, drum, hoop, mix, poly, starShape, tube, turn } from '../shapes'
import type { Look } from '../types'
import { palette as c } from './tokens'
import { chimney, door, gable, pane, plinth, shell, tower } from './walls'

const pi = Math.PI

const spots: Record<FreeKind, { p: V3; r: V3; s: number }> = {
  coordinator: { p: [1.5, 1.05, 1.15], r: [0, 0.4, 0], s: 1.2 },
  frontend: { p: [1.42, 0.6, 1.05], r: [0.1, 0, -0.18], s: 1.35 },
  logo: { p: [1.2, 0.55, 0.95], r: [0.1, 0, -0.16], s: 1.25 },
  build: { p: [1.5, 0.55, 1.05], r: [0, 0.5, -0.12], s: 1.35 },
  research: { p: [1.52, 0.55, 1.12], r: [0, 0.4, -0.12], s: 1.2 }
}
const standTool = (s: Sculpt, kind: FreeKind, look: Look) => s.within(spots[kind], () => carry(s, kind === 'coordinator' ? { ...look, color: '#f0503f' } : look))

export const home = (s: Sculpt, look: Look) => {
  const { kind, color } = look
  if (isDesign(kind)) {
    agentDesigns[kind].house(s, color)
    return
  }
  if (kind === 'logo') {
    s.within({ p: [-0.1, 0, -0.1] }, () => tower(s, 1.12, 1.75, color, 1.95))
    s.within({ p: [-0.1, 0.18, 1.02] }, () => door(s, 0.95, color))
    s.within({ p: [0.9, 1.15, 0.35], r: [0, 1.2, 0] }, () => pane(s, 0.42, 0.52))
    s.within({ p: [-1.1, 1.15, 0.35], r: [0, -1.2, 0] }, () => pane(s, 0.42, 0.52))
    s.add('metal', c.gold, cut('rooftop', starShape(0.46, 0.24), 0.12, 0.06), { p: [-0.1, 4.75, -0.1], r: [0, pi / 4, 0] })
    s.within({ p: [1.12, 0, -0.55], s: 0.52 }, () => tower(s, 1, 1.5, mix(color, '#ff7fd0', 0.35), 1.9))
    standTool(s, kind, look)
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
    standTool(s, kind, look)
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
    standTool(s, kind, look)
  }
  if (kind === 'frontend') {
    s.within({ p: [-0.62, 2.35, 0.1], r: [0, 0, 0.42] }, () => {
      s.add('metal', '#cfd6e4', drum(0.45, 0.36, 0.72, 20))
      s.add('skin', '#4cc3ff', drum(0.42, 0.42, 0.06, 20, 0.02), { p: [0, 0.68, 0] })
      s.add('metal', c.gold, hoop(0.44, 0.045, pi), { p: [0, 0.7, 0], r: [0, 0, 0] })
    })
    ;([['#4cc3ff', -1.02, 2.42, 0.3], ['#4cc3ff', -1.22, 2.12, 0.34], ['#ffd23d', 0.75, 2.28, 0.6], ['#7bd633', 0.98, 2.0, 0.1], ['#ffffff', 0.55, 2.55, -0.2]] as [string, number, number, number][]).forEach(([tone, x, y, z], i) =>
      s.add('skin', tone, blob(0.42 + (i % 2) * 0.16, 0.16, 0.42, 2, 14), { p: [x, y + 0.12, z], r: [0, 0, x < 0 ? 0.85 : -0.85] }))
    standTool(s, kind, look)
    s.within({ p: [-1.4, 0, 1.05] }, () => flowers(s))
  }
  if (kind === 'build') {
    s.within({ p: [0.55, 2.0, -0.45] }, () => chimney(s, 1.35))
    standTool(s, kind, look)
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
