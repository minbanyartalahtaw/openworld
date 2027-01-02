import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { agentDesigns } from '../../../../../items/agent-design'
import { mainCharacters } from '../../../../../items/main-character'
import { isDesign, isHero } from '../../../../../shared/shop'
import { dyed } from './materials'
import type { Look, Mood, Stuff } from '../types'
import { type Part, Sculpt, type V3, detail, drape, dye, fall, isMesh, blob, box, capeShape, chip, curvy, cut, drum, hoop, lock, mix, starShape, tube, turn } from '../shapes'
import { type Figure, type Hold, carry, dress, holdOf } from './dress'
import { drawBrows, drawCheeks, drawEyes, drawMouth } from './face'
import { palette as c } from './tokens'

const pi = Math.PI

const swept: [V3[], number][] = [
  [[[0.2, 0.44, 0.02], [-0.12, 0.54, 0.2], [-0.4, 0.38, 0.28], [-0.53, 0.1, 0.19]], 0.155],
  [[[0.22, 0.44, 0.06], [-0.02, 0.5, 0.31], [-0.24, 0.37, 0.41], [-0.38, 0.19, 0.42]], 0.16],
  [[[0.24, 0.44, 0.1], [0.14, 0.47, 0.35], [0, 0.35, 0.45], [-0.12, 0.2, 0.49]], 0.145],
  [[[0.16, 0.44, 0.02], [0.34, 0.48, 0.16], [0.48, 0.33, 0.21], [0.53, 0.1, 0.17]], 0.14],
  [[[0.18, 0.44, 0.08], [0.28, 0.45, 0.32], [0.35, 0.33, 0.4], [0.36, 0.19, 0.43]], 0.13],
  [[[0.06, 0.4, -0.06], [0.02, 0.6, -0.12], [0.1, 0.74, -0.2], [0.24, 0.8, -0.26]], 0.12],
  [[[-0.08, 0.4, -0.12], [-0.12, 0.56, -0.2], [-0.1, 0.66, -0.32], [-0.02, 0.69, -0.42]], 0.11]
]
const leather = '#9a5a2e'
const sky = '#2f8bf0'
const scarlet = '#f0503f'

const drawHead = (s: Sculpt, { kind, skin, hair, color }: Figure) => {
  s.add('skin', skin, blob(1, 0.9, 0.88, 2.5, 28))
  const hero = isHero(kind) ? mainCharacters[kind] : undefined
  if (!hero?.hooded) for (const k of [-1, 1]) {
    s.add('skin', skin, blob(0.17, 0.26, 0.2), { p: [k * 0.5, -0.03, 0] })
    if (hero || kind === 'player') s.add('skin', mix(skin, '#a8452e', 0.36), blob(0.05, 0.16, 0.1), { p: [k * 0.568, -0.025, 0.02], r: [0, -k * 0.25, 0] })
  }
  drawCheeks(s, skin)
  s.add('skin', mix(skin, '#ff7a5e', 0.22), blob(0.2, 0.17, 0.2), { p: [0, -0.06, 0.46] })
  const brow = (tone: string, y?: number, tilt?: number) => drawBrows(s, tone, y, tilt)
  const smile = () => drawMouth(s, skin)
  const mop = (tone: string) => s.add('cloth', tone, blob(1.09, 0.72, 0.95, 2.4, 24), { p: [0, 0.2, -0.1] })

  if (kind === 'player') {
    const light = mix(hair, '#ffb070', 0.16)
    mop(hair)
    swept.forEach(([path, r], i) => s.add('cloth', i % 2 ? light : hair, lock(path, r)))
    for (let i = 0; i < 6; i++) {
      const a = (i / 5 - 0.5) * pi * 0.7
      const at = (out: number, y: number): V3 => [Math.sin(a) * 0.53 * out, y, -Math.cos(a) * 0.46 * out - 0.08]
      s.add('cloth', i % 2 ? light : hair, lock([at(0.5, 0.34), at(0.72, 0.16), at(0.82, -0.06), at(1.06, -0.27)], 0.2))
    }
    brow(mix(hair, '#000000', 0.2), 0.215, 0.08)
    drawMouth(s, skin, 'grin')
  }
  if (kind === 'coordinator') {
    mop(hair)
    brow('#ffffff', 0.21, 0.16)
    s.add('cloth', hair, turn([[0.34, 0], [0.36, -0.16], [0.24, -0.42], [0, -0.58]], 18, true), { p: [0, -0.18, 0.26], s: [1.2, 1, 0.72] })
    for (const k of [-1, 1]) s.add('cloth', '#ffffff', tube([[0, 0, 0], [k * 0.17, -0.05, 0.03], [k * 0.36, 0.01, -0.06], [k * 0.43, 0.13, -0.09]], 0.105, 0.025, 12), { p: [0, -0.16, 0.45] })
    s.add('metal', c.gold, turn([[0.4, 0], [0.43, 0.02], [0.45, 0.22], [0.41, 0.22], [0.39, 0.05]], 26), { p: [0, 0.36, -0.04] })
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * pi * 2 + pi / 2
      const [x, z] = [Math.cos(a) * 0.43, Math.sin(a) * 0.43 - 0.04]
      s.add('metal', c.gold, turn([[0.13, 0], [0.09, 0.1], [0, 0.24]], 8), { p: [x, 0.55, z] })
      s.add('skin', i % 2 ? '#f0503f' : '#2f9df4', blob(0.11, 0.11, 0.11, 2, 10), { p: [x, 0.79, z] })
    }
  }
  if (kind === 'frontend') {
    mop(hair)
    s.add('cloth', hair, blob(0.42, 0.42, 0.4), { p: [-0.5, 0.35, -0.28] })
    s.add('cloth', hair, blob(0.42, 0.42, 0.4), { p: [0.5, 0.35, -0.28] })
    s.add('cloth', hair, blob(0.62, 0.24, 0.26, 2.3), { p: [0.16, 0.31, 0.37], r: [0.3, 0.15, -0.28] })
    s.add('cloth', color, turn([[0.34, 0], [0.56, 0.09], [0.6, 0.18], [0.45, 0.3], [0, 0.36]], 24, true), { p: [-0.1, 0.42, -0.05], r: [0.05, 0, 0.24] })
    s.add('cloth', mix(color, '#7a1030', 0.35), hoop(0.42, 0.06), { p: [-0.02, 0.42, -0.05], r: [pi / 2 + 0.05, 0.24, 0] })
    s.add('cloth', mix(color, '#7a1030', 0.35), drum(0.03, 0.045, 0.15, 8), { p: [-0.2, 0.75, -0.05], r: [0, 0, 0.35] })
    s.add('skin', '#4cc3ff', blob(0.14, 0.09, 0.05), { p: [-0.34, -0.1, 0.41], r: [0, -0.4, 0.4] })
    brow(hair)
    smile()
  }
  if (kind === 'logo') {
    mop(hair)
    for (const k of [-1, 1]) s.add('cloth', hair, blob(0.24, 0.66, 0.4, 2.3), { p: [k * 0.5, -0.12, -0.08], r: [0, 0, k * 0.08] })
    s.add('cloth', hair, blob(0.72, 0.24, 0.24, 2.3), { p: [-0.1, 0.3, 0.37], r: [0.3, -0.1, 0.24] })
    s.add('cloth', color, turn([[0.5, 0.05], [0.8, 0], [0.83, 0.04], [0.52, 0.13], [0.46, 0.14]], 28, true), { p: [0, 0.37, -0.04], r: [-0.12, 0, 0] })
    s.add('cloth', color, tube([[0, 0, 0], [0, 0.36, -0.03], [0.09, 0.68, -0.09], [0.32, 0.86, -0.08]], 0.52, 0.05, 20, 14), { p: [0, 0.4, -0.05] })
    s.add('cloth', c.gold, hoop(0.5, 0.055), { p: [0, 0.5, -0.05], r: [pi / 2 - 0.12, 0, 0] })
    s.add('metal', c.gold, cut('hatstar', starShape(0.2, 0.1), 0.05, 0.035), { p: [0, 0.63, 0.47], r: [-0.22, 0, 0] })
    brow(mix(hair, '#7a3010', 0.35), 0.19)
    smile()
    for (const [x, y] of [[-0.26, -0.04], [0.26, -0.04], [-0.34, -0.07], [0.34, -0.07]]) s.add('skin', '#d98a5e', blob(0.04, 0.04, 0.03, 2, 8), { p: [x, y - 0.02, 0.425] })
  }
  if (kind === 'build') {
    mop(hair)
    s.add('cloth', hair, blob(1.02, 0.52, 0.72, 2.6), { p: [0, -0.33, 0.15] })
    for (const x of [-0.28, 0, 0.28]) s.add('cloth', hair, blob(0.36, 0.42, 0.34), { p: [x, -0.48 - (x ? 0 : 0.07), 0.32] })
    for (const k of [-1, 1]) s.add('cloth', mix(hair, '#ffc070', 0.18), blob(0.34, 0.17, 0.2, 2.2), { p: [k * 0.15, -0.17, 0.47], r: [0, 0, -k * 0.24] })
    s.add('roof', color, turn([[0.57, 0], [0.57, 0.14], [0.46, 0.38], [0.2, 0.52], [0, 0.54]], 26, true), { p: [0, 0.24, -0.03] })
    s.add('roof', mix(color, '#102a80', 0.25), turn([[0.54, 0], [0.66, 0], [0.68, 0.05], [0.55, 0.1]], 26), { p: [0, 0.23, 0.03], s: [1, 1, 1.1] })
    s.add('roof', '#ffd23d', tube([[0, 0.35, 0.5], [0, 0.68, 0.32], [0, 0.82, -0.04], [0, 0.66, -0.42], [0, 0.3, -0.58]], 0.09, 0.09, 10, 16))
    brow(hair, 0.18, 0.2)
  }
  if (kind === 'research') {
    mop(hair)
    for (let i = 0; i < 9; i++) {
      const a = -0.35 + (i / 8) * (pi + 0.7)
      s.add('cloth', hair, blob(0.34, 0.34, 0.34, 2, 14), { p: [Math.cos(a) * 0.5, 0.08 + (i % 2) * 0.07, 0.05 - Math.sin(a) * 0.4] })
    }
    s.add('cloth', color, turn([[0.46, 0.05], [0.74, -0.03], [0.76, 0.02], [0.5, 0.12], [0.46, 0.4], [0.32, 0.5], [0, 0.46]], 28, true), { p: [0, 0.36, -0.04], r: [-0.12, 0, 0] })
    s.add('cloth', '#8a4c26', hoop(0.495, 0.05), { p: [0, 0.5, -0.05], r: [pi / 2 - 0.12, 0, 0] })
    s.add('cloth', '#fff3d9', cut('feather', starShape(0.2, 0.09, 2), 0.02, 0.02), { p: [0.46, 0.72, 0.1], r: [0, 0.9, -0.3], s: [0.8, 1.7, 1] })
    for (const k of [-1, 1]) s.add('metal', c.gold, hoop(0.175, 0.03), { p: [k * 0.2, 0.04, 0.475], r: [0, k * 0.12, 0] })
    s.add('metal', c.gold, chip(0.08, 0.035, 0.04, 0.01), { p: [0, 0.06, 0.5] })
    brow(hair, 0.27)
    smile()
  }
  if (isDesign(kind)) {
    mop(hair)
    brow(hair)
    smile()
    agentDesigns[kind].head(s, color)
  }
  if (hero) {
    brow(hair, 0.2, 0.1)
    drawMouth(s, skin, hero.mouth)
    hero.head(s, color)
  }
}

const sight: V3 = [0, 0.04, 0.43]
const irisOf = ({ kind }: Figure) => (kind === 'player' ? '#3f8f4f' : isHero(kind) ? mainCharacters[kind].eyes ?? '#8a5230' : undefined)

const drawBody = (s: Sculpt, { kind, color, wide }: Figure) => {
  const dark = mix(color, '#3a1630', 0.34)
  const w: V3 = [wide, 1, 0.5 + wide * 0.42]
  s.add('cloth', color, turn([[0, 0.02], [0.35, 0], [0.4, 0.04], [0.35, 0.22], [0.36, 0.42], [0.28, 0.62], [0.12, 0.72], [0, 0.73]], 24, true), { s: w })
  s.add('cloth', kind === 'player' ? sky : dark, turn([[0.36, -0.02], [0.41, -0.02], [0.42, 0.05], [0.37, 0.07]], 24), { s: w })
  s.add('wood', c.woodDark, turn([[0.34, 0], [0.385, 0.01], [0.385, 0.12], [0.34, 0.13]], 24), { p: [0, 0.2, 0], s: w })
  const front = 0.385 * w[2]
  s.add('metal', c.gold, box(0.2, 0.18, 0.07, 0.04), { p: [0, 0.17, front] })
  if (kind === 'player') {
    s.add('cloth', scarlet, hoop(0.25, 0.1), { p: [0, 0.66, 0.02], r: [pi / 2 - 0.16, 0, 0] })
    s.add('cloth', mix(scarlet, '#ffffff', 0.1), hoop(0.215, 0.08), { p: [0, 0.74, 0.01], r: [pi / 2 - 0.02, 0.1, 0] })
    s.add('cloth', scarlet, blob(0.19, 0.18, 0.15, 2.4), { p: [0.15, 0.64, 0.3] })
    s.add('cloth', scarlet, cut('scarf long', curvy([-0.05, 0], [[0, 0.03], [0.05, 0]], [[0.08, -0.16], [0.13, -0.31]], [[0.03, -0.27], [-0.07, -0.33]], [[-0.08, -0.14], [-0.05, 0]]), 0.035, 0.025), { p: [0.15, 0.61, 0.34], r: [0.02, 0.1, -0.02], s: [0.85, 0.85, 1] })
    s.add('cloth', mix(scarlet, '#7a1030', 0.2), cut('scarf short', curvy([-0.05, 0], [[0, 0.03], [0.05, 0]], [[0.08, -0.1], [0.1, -0.21]], [[0.01, -0.17], [-0.07, -0.22]], [[-0.07, -0.1], [-0.05, 0]]), 0.03, 0.022), { p: [0.13, 0.61, 0.325], r: [0, -0.1, -0.32] })
    s.add('wood', leather, tube([[-0.25, 0.62, 0.14], [-0.14, 0.48, 0.3], [0.08, 0.3, 0.35], [0.31, 0.14, 0.26]], 0.042, 0.042, 8, 16))
    s.within({ p: [0.27, 0.03, 0.31], r: [-0.04, 0.6, 0] }, () => {
      s.add('cloth', '#f2d494', drum(0.055, 0.055, 0.36, 12, 0.02), { p: [0.01, 0.12, -0.03], r: [0, 0, -0.5] })
      s.add('cloth', scarlet, hoop(0.055, 0.018), { p: [0.13, 0.34, -0.03], r: [pi / 2, 0.5, 0] })
      s.add('wood', leather, box(0.25, 0.22, 0.14, 0.06))
      s.add('wood', mix(leather, '#ffb870', 0.25), box(0.27, 0.11, 0.17, 0.05), { p: [0, 0.13, 0] })
      s.add('metal', c.gold, blob(0.065, 0.065, 0.04), { p: [0, 0.15, 0.09] })
    })
    s.add('cloth', sky, drape(0, 0.9, 0.018))
    s.add('cloth', c.gold, drape(0.88, 1, 0.024))
    const [x, y, z] = fall(0, 0.5)
    s.add('cloth', c.gold, cut('compass', starShape(0.17, 0.06, 4), 0.02, 0.018), { p: [x, y, z - 0.03], r: [0.33, 0, 0] })
    for (const k of [-1, 1]) s.add('metal', c.gold, blob(0.12, 0.12, 0.07), { p: [k * 0.26, 0.62, 0.12], r: [-0.4, k * 0.7, 0] })
  }
  if (kind === 'coordinator') {
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * pi * 2
      s.add('cloth', '#fff6e6', blob(0.24, 0.22, 0.24, 2, 12), { p: [Math.cos(a) * 0.35, 0.62, Math.sin(a) * 0.29] })
    }
    s.add('cloth', '#f0503f', cut('cape', capeShape(), 0.04, 0.03), { p: [0, 0.64, -0.36], r: [0.24, 0, 0], s: [1.25, 1, 1] })
  }
  if (kind === 'frontend') {
    s.add('cloth', '#fff3d9', box(0.42, 0.44, 0.06, 0.05, 0.86), { p: [0, 0.19, 0.31], r: [-0.1, 0, 0] })
    ;(['#4cc3ff', '#ffd23d', '#7bd633'] as const).forEach((tone, i) => s.add('skin', tone, blob(0.1, 0.1, 0.05, 2, 10), { p: [-0.11 + i * 0.11, 0.42 + (i % 2) * 0.08, 0.32] }))
    s.add('cloth', '#ffd23d', hoop(0.21, 0.065), { p: [0, 0.69, 0.02], r: [pi / 2 - 0.1, 0, 0] })
  }
  if (kind === 'logo') {
    s.add('cloth', mix(color, '#ffffff', 0.35), turn([[0.42, 0], [0.4, 0.05], [0.24, 0.24], [0.15, 0.26]], 22, true), { p: [0, 0.48, 0], s: [1, 1, 0.95] })
    s.add('metal', c.gold, cut('pin', starShape(0.1, 0.05), 0.04, 0.02), { p: [0, 0.57, 0.33], r: [-0.4, 0, 0] })
  }
  if (kind === 'build') {
    for (const k of [-1, 1]) s.add('wood', c.wood, box(0.11, 0.5, 0.06, 0.03), { p: [k * 0.2, 0.24, 0.37], r: [-0.18, 0, -k * 0.08] })
    s.add('wood', c.wood, box(0.2, 0.2, 0.12, 0.04), { p: [0.4, 0.06, 0.2], r: [0, 0.6, 0] })
  }
  if (kind === 'research') {
    s.add('wood', c.wood, box(0.56, 0.56, 0.3, 0.1), { p: [0, 0.14, -0.46] })
    s.add('wood', c.woodDark, box(0.6, 0.2, 0.34, 0.08), { p: [0, 0.52, -0.46] })
    for (const [x, tone] of [[-0.15, '#fff3d9'], [0.08, '#ffd23d']] as [number, string][]) s.add('cloth', tone, drum(0.07, 0.07, 0.6, 12), { p: [x, 0.55, -0.44], r: [0, 0, -x] })
    s.add('wood', c.woodDark, tube([[-0.28, 0.66, 0.05], [0, 0.42, 0.36], [0.3, 0.2, 0.3]], 0.045, 0.045, 8))
  }
  if (isDesign(kind)) agentDesigns[kind].body(s, color)
  if (isHero(kind)) mainCharacters[kind].body(s, color)
}

const drawArm = (s: Sculpt, { kind, color, skin }: Figure, side: number) => {
  const big = kind === 'build' ? 1.35 : 1
  s.add('cloth', color, tube([[0, 0.02, 0], [side * 0.11, -0.12, 0.01], [side * 0.15, -0.27, 0.04]], 0.135 * big, 0.12 * big, 14))
  s.add('cloth', color, blob(0.29 * big, 0.28 * big, 0.28 * big), { p: [0, 0, 0] })
  if (kind === 'player') {
    s.within({ p: [side * 0.165, -0.34, 0.05], r: [-0.1, 0, side * 0.12] }, () => {
      s.add('wood', leather, turn([[0.1, -0.03], [0.125, -0.02], [0.155, 0.11], [0.13, 0.13]], 18, true))
      s.add('metal', c.gold, hoop(0.142, 0.02), { p: [0, 0.1, 0], r: [pi / 2, 0, 0] })
    })
  } else s.add(kind === 'build' ? 'metal' : 'cloth', kind === 'build' ? c.gold : mix(color, '#3a1630', 0.34), hoop(0.105 * big, 0.045), { p: [side * 0.155, -0.28, 0.045], r: [pi / 2 - 0.1, side * 0.2, 0] })
  const glove = kind === 'build' ? c.wood : isHero(kind) ? mainCharacters[kind].glove ?? skin : skin
  const fist: V3 = side < 0 ? [0.5, 0, 0.12] : [0, 0, 0]
  s.within({ p: [side * 0.17, -0.4, 0.06], r: fist }, () => s.within({ p: [-side * 0.17, 0.4, -0.06] }, () => {
    s.add('skin', glove, blob(0.26 * big, 0.25 * big, 0.26 * big, 2.4), { p: [side * 0.17, -0.4, 0.06] })
    s.add('skin', glove, blob(0.1, 0.16, 0.1), { p: [side * 0.08, -0.36, 0.15], r: [0.4, 0, side * 0.4] })
    if (kind === 'player' || isHero(kind)) for (let i = 0; i < 3; i++) {
      if (side > 0) s.add('skin', glove, blob(0.13, 0.13, 0.098), { p: [0.16, -0.475 + Math.abs(i - 1) * 0.012, 0.138 - i * 0.078], r: [0.12 - i * 0.12, 0, -0.18] })
      else s.add('skin', glove, blob(0.18, 0.078, 0.1), { p: [-0.185 + i * 0.006, -0.345 - i * 0.068, 0.168 - i * 0.008], r: [0, 0.15, 0.36] })
    }
  }))
  if (side > 0 && isHero(kind)) mainCharacters[kind].left?.(s)
}

const drawLeg = (s: Sculpt, { kind }: Figure) => {
  const { legs, boot } = isHero(kind) ? mainCharacters[kind] : { legs: kind === 'player' ? '#5b7fb8' : '#6a5670', boot: kind === 'coordinator' ? '#a5402f' : c.woodDark }
  s.add('cloth', legs, blob(0.29, 0.38, 0.3, 2.4), { p: [0, -0.12, 0] })
  s.add('wood', boot, blob(0.31, 0.25, 0.46, 2.8), { p: [0, -0.32, 0.06] })
  if (kind === 'player') {
    s.add('wood', leather, turn([[0.12, 0], [0.155, 0.01], [0.175, 0.1], [0.15, 0.12], [0.12, 0.1]], 18, true), { p: [0, -0.26, 0] })
    s.add('wood', '#4a2a1a', blob(0.33, 0.07, 0.48, 3), { p: [0, -0.415, 0.06] })
    s.add('metal', c.gold, blob(0.07, 0.07, 0.04), { p: [0, -0.2, 0.17] })
    s.add('wood', mix(leather, '#3a1a10', 0.25), blob(0.27, 0.15, 0.2, 2.6), { p: [0, -0.35, 0.215] })
    for (const [y, z] of [[-0.202, 0.215], [-0.226, 0.255]]) s.add('cloth', '#f2d494', tube([[-0.09, y - 0.03, z - 0.035], [0, y + 0.012, z - 0.004], [0.09, y - 0.03, z - 0.035]], 0.014, 0.014, 8, 8))
  } else s.add('wood', mix(boot, '#ffd9a0', 0.35), hoop(0.135, 0.05), { p: [0, -0.21, 0], r: [pi / 2, 0, 0] })
}

type Limb = 'head' | 'eyes' | 'body' | 'left' | 'right' | 'leg' | 'tool'
const rest: Record<'left' | 'right', V3> = { left: [0.1, 0, 0.12], right: [-0.66, 0, -0.26] }
const parts = new Map<string, Record<Limb, Part[]>>()
const carve = (look: Look) => {
  const key = `${look.kind}${detail.low}`
  const made = parts.get(key)
  if (made) return made
  const make = (draw: (s: Sculpt, look: Figure) => void) => dye((s, color) => draw(s, { ...dress(look), color }))
  const all: Record<Limb, Part[]> = {
    head: make(drawHead),
    eyes: make((s, l) => drawEyes(s, sight, irisOf(l))),
    body: make(drawBody),
    left: make((s, l) => drawArm(s, l, 1)),
    right: make((s, l) => drawArm(s, l, -1)),
    leg: make(drawLeg),
    tool: make(carry)
  }
  parts.set(key, all)
  return all
}

export const blobShadow = new THREE.Mesh(new THREE.CircleGeometry(0.62, 28).rotateX(-pi / 2), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 v;\nvoid main() {\nv = uv * 2.0 - 1.0;\nmat4 m = modelViewMatrix;\n#ifdef USE_INSTANCING\nm = m * instanceMatrix;\n#endif\ngl_Position = projectionMatrix * m * vec4(position, 1.0); }',
  fragmentShader: 'varying vec2 v; void main() { gl_FragColor = vec4(0.13, 0.12, 0.25, 0.42 * smoothstep(1.0, 0.35, length(v))); }'
}))

export class Person {
  root = new THREE.Group()
  mood: Mood = 'idle'
  facing = 0
  height = 2.2
  private rig = new THREE.Group()
  private head: THREE.Group
  private eyes: THREE.Group
  private body = new THREE.Group()
  private left: THREE.Group
  private right: THREE.Group
  private legs: THREE.Group[]
  private tool: THREE.Group
  private clock: number
  private hold: Hold

  constructor(public look: Look, blobbed = true) {
    const p = carve(look)
    const limb = (list: Part[]) => {
      const group = new THREE.Group()
      for (const { kind, geo } of list) {
        const mesh = new THREE.Mesh(geo, dyed(kind, look.color))
        mesh.userData.kind = kind
        mesh.castShadow = kind !== 'glow'
        mesh.receiveShadow = true
        group.add(mesh)
      }
      return group
    }
    const { wide: w, tall } = dress(look)
    this.head = limb(p.head)
    this.eyes = limb(p.eyes)
    this.left = limb(p.left)
    this.right = limb(p.right)
    this.tool = limb(p.tool)
    this.legs = [-1, 1].map((k) => {
      const leg = limb(p.leg)
      leg.position.set(k * 0.17 * w, 0.44, 0)
      return leg
    })
    this.body.position.y = 0.42
    this.head.position.set(0, 1.08, 0.02)
    this.eyes.position.set(...sight)
    this.left.position.set(0.33 * w, 0.52, 0)
    this.right.position.set(-0.33 * w, 0.52, 0)
    this.tool.position.set(-0.17, -0.42, 0.1)
    this.left.rotation.set(...rest.left)
    this.right.rotation.set(...rest.right)
    this.hold = holdOf(look.kind)
    this.tool.rotation.set(this.hold[0], this.hold[2], this.hold[1], 'XZY')
    this.head.add(this.eyes)
    this.right.add(this.tool)
    this.body.add(limb(p.body), this.head, this.left, this.right)
    this.rig.add(this.body, ...this.legs)
    this.root.add(this.rig)
    if (blobbed) {
      const shadow = blobShadow.clone()
      shadow.position.y = 0.03
      shadow.renderOrder = 1
      this.root.add(shadow)
    }
    this.height = tall
    this.clock = look.name.length * 1.7
  }

  tick(dt: number, turnFast = true) {
    this.clock += dt
    const t = this.clock
    const sleeping = this.mood === 'sleep'
    let gap = this.facing - this.root.rotation.y
    gap = Math.atan2(Math.sin(gap), Math.cos(gap))
    this.root.rotation.y += gap * (turnFast ? Math.min(1, dt * 11) : 1)
    const aim = { y: Math.sin(t * 2.4) * 0.012, lean: 0, head: [0, Math.sin(t * 0.7) * 0.14, Math.sin(t * 1.1) * 0.03], left: [0.1, 0, 0.12 + Math.sin(t * 2.4) * 0.03], right: rest.right, leg: 0, squash: Math.sin(t * 2.4) * 0.012, hold: this.hold[0] }
    if (this.mood === 'walk') {
      const step = Math.sin(t * 11)
      Object.assign(aim, { y: Math.abs(step) * 0.09, lean: 0.13, leg: step * 0.85, left: [step * -0.9, 0, 0.2], right: [-0.7 + step * 0.35, 0, -0.1], head: [-0.06, 0, Math.sin(t * 5.5) * 0.06], hold: this.hold[0] - 0.2 })
    } else if (this.mood === 'work') {
      const k = (t * 1.25) % 1
      const hit = k < 0.6 ? -0.5 - Math.sin((k / 0.6) * pi / 2) * 1.6 : -2.1 + Math.sin(((k - 0.6) / 0.4) * pi / 2) * 1.6
      Object.assign(aim, { lean: k < 0.6 ? -0.06 : 0.17, right: [hit, 0.1, 0.1], left: [-0.7, 0, 0.1], head: [0.12, 0.05, 0], hold: 1 })
    } else if (this.mood === 'talk') {
      Object.assign(aim, { left: [-1.35 + Math.sin(t * 6) * 0.25, 0.2, 0.45 + Math.sin(t * 4.3) * 0.2], head: [Math.sin(t * 7) * 0.07, Math.sin(t * 1.7) * 0.2, Math.sin(t * 2.9) * 0.08], squash: Math.sin(t * 7) * 0.02 })
    } else if (this.mood === 'alert') {
      const hop = Math.max(0, Math.sin(t * 6.5))
      Object.assign(aim, { y: hop * 0.24, squash: hop * 0.07 - 0.03, left: [-2.75, 0, 0.35 + Math.sin(t * 13) * 0.35], head: [-0.1, 0, Math.sin(t * 6.5) * 0.08] })
    } else if (sleeping) {
      Object.assign(aim, { lean: 0.08, head: [0.36 + Math.sin(t * 1.4) * 0.05, 0, 0.18], left: [-0.1, 0, 0.05], squash: Math.sin(t * 1.4) * 0.03 })
    }
    const k = Math.min(1, dt * 16)
    const ease = (part: THREE.Object3D, [x, y, z]: number[]) => {
      part.rotation.x += (x - part.rotation.x) * k
      part.rotation.y += (y - part.rotation.y) * k
      part.rotation.z += (z - part.rotation.z) * k
    }
    this.rig.position.y += (aim.y - this.rig.position.y) * Math.min(1, dt * 25)
    this.body.rotation.x += (aim.lean - this.body.rotation.x) * k
    this.body.scale.set(1 - aim.squash * 0.6, 1 + aim.squash, 1 - aim.squash * 0.6)
    ease(this.head, aim.head)
    ease(this.left, aim.left)
    ease(this.right, aim.right)
    this.legs.forEach((leg, i) => { leg.rotation.x += ((i ? -1 : 1) * aim.leg - leg.rotation.x) * k })
    this.tool.rotation.x += (aim.hold - this.tool.rotation.x) * k
    const blink = t % 3.7 < 0.13
    this.eyes.scale.y = sleeping ? 0.1 : blink ? 0.12 : 1
  }
}

const statues = new Map<string, Part[]>()
export const statue = (look: Look) => {
  const key = `${look.kind}${detail.low}`
  const made = statues.get(key)
  if (made) return made
  const person = new Person(look, false)
  for (let i = 0; i < 40; i++) person.tick(0.03)
  person.root.updateMatrixWorld(true)
  const piles = new Map<Stuff, THREE.BufferGeometry[]>()
  person.root.traverse((o) => {
    if (!isMesh(o)) return
    const kind = o.userData.kind as Stuff
    piles.set(kind, [...(piles.get(kind) ?? []), o.geometry.clone().applyMatrix4(o.matrixWorld)])
  })
  const all = [...piles].map(([kind, list]) => ({ kind, geo: mergeGeometries(list) }))
  statues.set(key, all)
  return all
}
