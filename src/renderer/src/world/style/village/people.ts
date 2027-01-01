import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { agentDesigns } from '../../../../../items/agent-design'
import { mainCharacters } from '../../../../../items/main-character'
import { isDesign, isHero } from '../../../../../shared/shop'
import { dyed } from './materials'
import type { Look, Mood, Stuff } from '../types'
import { type Part, Sculpt, type V3, detail, dye, isMesh, blob, box, capeShape, chip, cut, drum, hoop, mix, starShape, tube, turn } from '../shapes'
import { type Figure, carry, dress } from './dress'
import { palette as c } from './tokens'

const pi = Math.PI

const drawHead = (s: Sculpt, { kind, skin, hair, color }: Figure) => {
  s.add('skin', skin, blob(1, 0.9, 0.88, 2.5, 28))
  for (const k of [-1, 1]) {
    s.add('skin', skin, blob(0.17, 0.26, 0.2), { p: [k * 0.5, -0.03, 0] })
    s.add('skin', mix(skin, '#ff6a5e', 0.32), blob(0.17, 0.1, 0.05), { p: [k * 0.31, -0.13, 0.398], r: [0, k * 0.32, 0] })
  }
  s.add('skin', mix(skin, '#ff7a5e', 0.22), blob(0.2, 0.17, 0.2), { p: [0, -0.06, 0.46] })
  const brow = (tone: string, y = 0.2, tilt = -0.12) => {
    for (const k of [-1, 1]) s.add('cloth', tone, blob(0.25, 0.08, 0.1, 2.6, 12), { p: [k * 0.2, y, 0.43], r: [0, k * 0.2, k * tilt] })
  }
  const smile = () => s.add('skin', '#7a2b22', hoop(0.11, 0.024, pi), { p: [0, -0.2, 0.435], r: [0.1, 0, pi] })
  const mop = (tone: string) => s.add('cloth', tone, blob(1.09, 0.72, 0.95, 2.4, 24), { p: [0, 0.2, -0.1] })

  if (kind === 'player') {
    mop(hair)
    const locks: [V3, V3, number][] = [[[-0.36, 0.34, 0.34], [0.6, 0.2, 0.7], 0.42], [[-0.12, 0.42, 0.4], [0.6, 0, 0.4], 0.46], [[0.15, 0.42, 0.4], [0.6, 0, -0.2], 0.46], [[0.38, 0.32, 0.32], [0.6, -0.2, -0.6], 0.4], [[0.04, 0.42, 0.02], [-0.5, 0, 0.3], 0.5], [[-0.22, 0.38, -0.12], [-0.7, 0, 0.6], 0.46], [[0.26, 0.38, -0.1], [-0.7, 0, -0.5], 0.44]]
    locks.forEach(([p, r, w], i) => s.add('cloth', i % 2 ? mix(hair, '#ffb070', 0.14) : hair, turn([[0.2, 0], [0.19, 0.14], [0.08, 0.36], [0, 0.44]], 12, true), { p, r: [r[0] + (i < 4 ? 1.6 : 0), 0, r[2]], s: [w * 2, w * 1.7, w * 1.5] }))
    brow(mix(hair, '#000000', 0.2))
    smile()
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
  if (isHero(kind)) {
    brow(hair)
    smile()
    mainCharacters[kind].head(s, color)
  }
}

const drawEyes = (s: Sculpt) => {
  for (const k of [-1, 1]) {
    s.add('skin', '#ffffff', blob(0.22, 0.27, 0.12), { p: [k * 0.2, 0, 0], r: [0, k * 0.16, 0] })
    s.add('skin', '#33201c', blob(0.12, 0.17, 0.07), { p: [k * 0.18, -0.005, 0.045], r: [0, k * 0.16, 0] })
    s.add('skin', '#ffffff', blob(0.045, 0.055, 0.03, 2, 8), { p: [k * 0.18 + 0.03, 0.045, 0.08] })
  }
}

const drawBody = (s: Sculpt, { kind, color, wide }: Figure) => {
  const dark = mix(color, '#3a1630', 0.34)
  const w: V3 = [wide, 1, 0.5 + wide * 0.42]
  s.add('cloth', color, turn([[0, 0.02], [0.35, 0], [0.4, 0.04], [0.35, 0.22], [0.36, 0.42], [0.28, 0.62], [0.12, 0.72], [0, 0.73]], 24, true), { s: w })
  s.add('cloth', dark, turn([[0.36, -0.02], [0.41, -0.02], [0.42, 0.05], [0.37, 0.07]], 24), { s: w })
  s.add('wood', c.woodDark, turn([[0.34, 0], [0.385, 0.01], [0.385, 0.12], [0.34, 0.13]], 24), { p: [0, 0.2, 0], s: w })
  const front = 0.385 * w[2]
  s.add('metal', c.gold, box(0.2, 0.18, 0.07, 0.04), { p: [0, 0.17, front] })
  if (kind === 'player') {
    s.add('cloth', '#f0503f', hoop(0.24, 0.095), { p: [0, 0.68, 0.02], r: [pi / 2 - 0.1, 0, 0] })
    s.add('cloth', '#f0503f', box(0.16, 0.42, 0.07, 0.03, 1.2), { p: [0.16, 0.26, 0.31], r: [-0.12, 0, 0.1] })
    s.add('cloth', '#2f9df4', cut('cape', capeShape(), 0.04, 0.03), { p: [0, 0.66, -0.29], r: [0.22, 0, 0] })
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
  s.add(kind === 'build' ? 'metal' : 'cloth', kind === 'build' ? c.gold : mix(color, '#3a1630', 0.34), hoop(0.105 * big, 0.045), { p: [side * 0.155, -0.28, 0.045], r: [pi / 2 - 0.1, side * 0.2, 0] })
  const glove = kind === 'build' ? c.wood : isHero(kind) ? mainCharacters[kind].glove ?? skin : skin
  s.add('skin', glove, blob(0.26 * big, 0.25 * big, 0.26 * big, 2.4), { p: [side * 0.17, -0.4, 0.06] })
  s.add('skin', glove, blob(0.1, 0.16, 0.1), { p: [side * 0.08, -0.36, 0.15], r: [0.4, 0, side * 0.4] })
  if (side > 0 && isHero(kind)) mainCharacters[kind].left?.(s)
}

const drawLeg = (s: Sculpt, { kind }: Figure) => {
  const { legs, boot } = isHero(kind) ? mainCharacters[kind] : { legs: kind === 'player' ? '#5b7fb8' : '#6a5670', boot: kind === 'coordinator' ? '#a5402f' : c.woodDark }
  s.add('cloth', legs, blob(0.29, 0.38, 0.3, 2.4), { p: [0, -0.12, 0] })
  s.add('wood', boot, blob(0.31, 0.25, 0.46, 2.8), { p: [0, -0.32, 0.06] })
  s.add('wood', mix(boot, '#ffd9a0', 0.35), hoop(0.135, 0.05), { p: [0, -0.21, 0], r: [pi / 2, 0, 0] })
}

type Limb = 'head' | 'eyes' | 'body' | 'left' | 'right' | 'leg' | 'tool'
const parts = new Map<string, Record<Limb, Part[]>>()
const carve = (look: Look) => {
  const key = `${look.kind}${detail.low}`
  const made = parts.get(key)
  if (made) return made
  const make = (draw: (s: Sculpt, look: Figure) => void) => dye((s, color) => draw(s, { ...dress(look), color }))
  const all: Record<Limb, Part[]> = {
    head: make(drawHead),
    eyes: make((s) => drawEyes(s)),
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
    this.eyes.position.set(0, 0.04, 0.43)
    this.left.position.set(0.33 * w, 0.52, 0)
    this.right.position.set(-0.33 * w, 0.52, 0)
    this.tool.position.set(-0.17, -0.42, 0.1)
    this.tool.rotation.z = 0.36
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
    const aim = { y: Math.sin(t * 2.4) * 0.012, lean: 0, head: [0, Math.sin(t * 0.7) * 0.14, Math.sin(t * 1.1) * 0.03], left: [0.1, 0, 0.12 + Math.sin(t * 2.4) * 0.03], right: [-0.5, 0, -0.26], leg: 0, squash: Math.sin(t * 2.4) * 0.012, hold: 0.55 }
    if (this.mood === 'walk') {
      const step = Math.sin(t * 11)
      Object.assign(aim, { y: Math.abs(step) * 0.09, lean: 0.13, leg: step * 0.85, left: [step * -0.9, 0, 0.2], right: [-0.7 + step * 0.35, 0, -0.1], head: [-0.06, 0, Math.sin(t * 5.5) * 0.06], hold: 0.55 })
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
