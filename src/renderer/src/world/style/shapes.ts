import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Stuff } from './types'

export type V3 = [number, number, number]
export type V2 = [number, number]
export interface Put { p?: V3; r?: V3; s?: V3 | number; vary?: number }

export const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Like instanceof, but keeps the geometry's type. */
export const isMesh = (o: THREE.Object3D): o is THREE.Mesh => o instanceof THREE.Mesh

export const mix = (a: string, b: string, k: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`

export const detail = { low: false }

const store = new Map<string, THREE.BufferGeometry>()
const keep = (name: string, make: () => THREE.BufferGeometry) => {
  const key = `${detail.low ? 'low' : ''}${name}`
  let geo = store.get(key)
  if (!geo) {
    geo = make()
    if (geo.index) geo = geo.toNonIndexed()
    store.set(key, geo)
  }
  return geo
}

export const box = (w: number, h: number, d: number, r = 0.07, top = 1) => keep(`box${[w, h, d, r, top].join()}`, () => {
  const geo = (detail.low ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, r > 0.09 ? 2 : 1, Math.min(r, w / 2.05, h / 2.05, d / 2.05))).translate(0, h / 2, 0)
  if (top !== 1) {
    const pos = geo.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const k = 1 + (top - 1) * (pos.getY(i) / h)
      pos.setXYZ(i, pos.getX(i) * k, pos.getY(i), pos.getZ(i) * k)
    }
  }
  return geo
})

export const chip = (w: number, h: number, d: number, r = 0.05) => keep(`chip${[w, h, d, r].join()}`, () =>
  detail.low ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.05, h / 2.05, d / 2.05)))

export const blob = (w: number, h: number, d: number, e = 2, full = 20) => keep(`blob${[w, h, d, e, full].join()}`, () => {
  const seg = Math.min(full, detail.low ? 8 : Math.max(w, h, d) < 0.3 ? 12 : full)
  const geo = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7))
  const pos = geo.getAttribute('position')
  const nor = geo.getAttribute('normal')
  const n = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    const v = [pos.getX(i), pos.getY(i), pos.getZ(i)]
    const k = Math.pow(v.reduce((sum, c) => sum + Math.pow(Math.abs(c), e), 0), -1 / e)
    const u = v.map((c) => c * k)
    pos.setXYZ(i, (u[0] * w) / 2, (u[1] * h) / 2, (u[2] * d) / 2)
    const g = u.map((c, a) => (Math.sign(c) * Math.pow(Math.abs(c), e - 1)) / [w, h, d][a])
    n.set(g[0], g[1], g[2]).normalize()
    nor.setXYZ(i, n.x, n.y, n.z)
  }
  return geo
})

export const puff = (r: number, seed = 1, rough = 0.12) => keep(`puff${[r, seed, rough].join()}`, () => {
  const geo = new THREE.IcosahedronGeometry(r, detail.low ? 1 : 3)
  const pos = geo.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i) / r, pos.getY(i) / r, pos.getZ(i) / r]
    const k = 1 + rough * (Math.sin(x * 5 + seed) * Math.sin(y * 5 + seed * 2) + Math.sin(z * 6 + seed * 3) * 0.6)
    pos.setXYZ(i, x * r * k, y * r * k, z * r * k)
  }
  return geo
})

export const turn = (profile: V2[], seg = 20, smooth = false) => keep(`turn${profile.join()},${seg},${smooth}`, () => {
  const points = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y))
  const line = smooth ? new THREE.SplineCurve(points).getPoints(profile.length * (detail.low ? 1 : 4)).map((p) => new THREE.Vector2(Math.max(p.x, 0.0001), p.y)) : points
  return new THREE.LatheGeometry(line, detail.low ? Math.min(seg, 9) : seg)
})

export const drum = (top: number, bottom: number, h: number, seg = 20, b = 0.05) => {
  const e = Math.min(b, h / 3, top * 0.8, bottom * 0.8)
  return turn([[0, 0], [bottom - e, 0], [bottom - e * 0.3, e * 0.3], [bottom, e], [top, h - e], [top - e * 0.3, h - e * 0.3], [top - e, h], [0, h]], seg)
}

export const tube = (path: V3[], from: number, to: number, round = 10, long = 10) => keep(`tube${path.join()},${[from, to, round, long].join()}`, () => {
  const [seg, steps] = detail.low ? [5, Math.ceil(long / 2)] : [round, long]
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)))
  const geo = new THREE.TubeGeometry(curve, steps, 1, seg)
  const pos = geo.getAttribute('position')
  const v = new THREE.Vector3()
  for (let i = 0; i <= steps; i++) {
    const c = curve.getPointAt(i / steps)
    const r = from + (to - from) * (i / steps)
    for (let j = 0; j <= seg; j++) {
      const n = i * (seg + 1) + j
      v.fromBufferAttribute(pos, n).sub(c).multiplyScalar(r).add(c)
      pos.setXYZ(n, v.x, v.y, v.z)
    }
  }
  return geo
})

export const hoop = (r: number, thick: number, arc = Math.PI * 2) => keep(`hoop${[r, thick, arc].join()}`, () => new THREE.TorusGeometry(r, thick, detail.low ? 4 : 10, detail.low ? 12 : 28, arc))

export const cut = (key: string, shape: () => THREE.Shape, depth: number, bevel = 0.05) => keep(`cut${key},${depth},${bevel}`, () =>
  new THREE.ExtrudeGeometry(shape(), { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: detail.low ? 1 : 3, curveSegments: detail.low ? 4 : 10 }).translate(0, 0, -depth / 2))

export const poly = (points: V2[]) => () => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))

export const starShape = (outer: number, inner: number, tips = 5) => poly(Array.from({ length: tips * 2 }, (_, i) => {
  const a = (i / (tips * 2)) * Math.PI * 2 + Math.PI / 2
  const r = i % 2 ? inner : outer
  return [Math.cos(a) * r, Math.sin(a) * r] as V2
}))

export const flameShape = () => {
  const s = new THREE.Shape()
  s.moveTo(0, -1)
  s.bezierCurveTo(0.55, -1, 0.85, -0.66, 0.85, -0.2)
  s.bezierCurveTo(0.85, 0.2, 0.66, 0.42, 0.52, 0.68)
  s.bezierCurveTo(0.46, 0.5, 0.4, 0.4, 0.28, 0.34)
  s.bezierCurveTo(0.34, 0.8, 0.14, 1.14, -0.22, 1.36)
  s.bezierCurveTo(-0.16, 0.8, -0.85, 0.42, -0.85, -0.2)
  s.bezierCurveTo(-0.85, -0.66, -0.55, -1, 0, -1)
  return s
}

export const archShape = (w: number, h: number) => () => {
  const s = new THREE.Shape()
  s.moveTo(-w / 2, 0)
  s.lineTo(w / 2, 0)
  s.lineTo(w / 2, h - w / 2)
  s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false)
  s.lineTo(-w / 2, 0)
  return s
}

export const capeShape = (wide = 1) => () => {
  const s = new THREE.Shape()
  s.moveTo(-0.24 * wide, 0)
  s.lineTo(0.24 * wide, 0)
  s.quadraticCurveTo(0.32 * wide, -0.4, 0.42 * wide, -0.74)
  s.quadraticCurveTo(0, -0.86, -0.42 * wide, -0.74)
  s.quadraticCurveTo(-0.32 * wide, -0.4, -0.24 * wide, 0)
  return s
}

/** A closed lock of hair along a path: thick near its root and pointed at its tip. */
export const lock = (path: V3[], r: number) => keep(`lock${path.join()},${r}`, () => {
  const [seg, steps] = detail.low ? [5, 5] : [10, 12]
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)))
  const geo = new THREE.TubeGeometry(curve, steps, 1, seg)
  const pos = geo.getAttribute('position')
  const v = new THREE.Vector3()
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const c = curve.getPointAt(t)
    const wide = r * (t < 0.4 ? Math.sqrt(1 - (1 - t / 0.4) ** 2) : Math.cos(((t - 0.4) / 0.6) * (Math.PI / 2)) ** 0.8)
    for (let j = 0; j <= seg; j++) {
      const n = i * (seg + 1) + j
      v.fromBufferAttribute(pos, n).sub(c).multiplyScalar(Math.max(wide, 0.0001)).add(c)
      pos.setXYZ(n, v.x, v.y, v.z)
    }
  }
  return geo
})

export const fall = (u: number, v: number): V3 => {
  const wide = 0.25 + 0.27 * v ** 0.8
  return [u * wide, 0.7 - 0.8 * v + 0.05 * u * u * v, -0.29 - 0.2 * v - 0.08 * v * v + u * u * 0.15 - Math.cos(u * Math.PI * 3) * 0.035 * v]
}
/** A cloth that hangs from the shoulders in soft folds, from `top` to `low` of its length (0 to 1). */
export const drape = (top: number, low: number, thick: number) => keep(`drape${[top, low, thick].join()}`, () => {
  const [across, down] = detail.low ? [8, 3] : [24, top > 0.5 ? 2 : 8]
  const spots: number[] = []
  const faces: number[] = []
  const row = across + 1
  const side = row * (down + 1)
  for (const k of [-1, 1]) for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
    const [x, y, z] = fall((i / across) * 2 - 1, top + ((low - top) * j) / down)
    spots.push(x, y, z + k * thick)
  }
  const quad = (a: number, b: number, c: number, d: number) => faces.push(a, b, c, a, c, d)
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    const a = j * row + i
    quad(a, a + 1, a + row + 1, a + row)
    quad(side + a, side + a + row, side + a + row + 1, side + a + 1)
  }
  for (let j = 0; j < down; j++) {
    const [a, b] = [j * row, j * row + across]
    quad(a, a + row, side + a + row, side + a)
    quad(b, side + b, side + b + row, b + row)
  }
  for (let i = 0; i < across; i++) {
    const b = down * row + i
    quad(i, side + i, side + i + 1, i + 1)
    quad(b, b + 1, side + b + 1, side + b)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return geo
})

/** A thin sheet between two lines that lies on a curved ground, such as a mouth on a face. Its edge goes into the ground. */
export const patch = (key: string, half: number, top: (u: number) => number, low: (u: number) => number, ground: (x: number, y: number) => number, facing: (x: number, y: number) => V3) => keep(`patch${key}`, () => {
  const [across, down] = detail.low ? [8, 3] : [24, 8]
  const [spots, normals, faces]: number[][] = [[], [], []]
  for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
    const u = -Math.cos((i / across) * Math.PI)
    const x = u * half
    const y = top(u) + (low(u) - top(u)) * (j / down)
    spots.push(x, y, ground(x, y) - (i % across && j % down ? 0 : 0.012))
    normals.push(...facing(x, y))
    if (i === across || j === down) continue
    const a = j * (across + 1) + i
    const b = a + across + 1
    faces.push(a, b, b + 1, a, b + 1, a + 1)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geo.setIndex(faces)
  return geo
})

export const curvy = (start: V2, ...bends: [V2, V2][]) => () => {
  const s = new THREE.Shape()
  s.moveTo(...start)
  for (const [pull, end] of bends) s.quadraticCurveTo(...pull, ...end)
  return s
}

export const shellShape = (open: number, down: number) => keep(`shell${[open, down].join()}`, () =>
  new THREE.SphereGeometry(1, 36, 22, open + Math.PI / 2, (Math.PI - open) * 2, 0, Math.PI * down))

export const inside = (geo: THREE.BufferGeometry) => {
  const turned = geo.clone()
  for (const name of ['position', 'normal']) {
    const list = turned.getAttribute(name)
    for (let i = 0; i < list.count; i += 3) {
      const [x, y, z] = [list.getX(i), list.getY(i), list.getZ(i)]
      list.setXYZ(i, list.getX(i + 1), list.getY(i + 1), list.getZ(i + 1))
      list.setXYZ(i + 1, x, y, z)
    }
  }
  const nor = turned.getAttribute('normal')
  for (let i = 0; i < nor.count; i++) nor.setXYZ(i, -nor.getX(i), -nor.getY(i), -nor.getZ(i))
  return turned
}

const wrapUv = (geo: THREE.BufferGeometry, scale: THREE.Vector3) => {
  const pos = geo.getAttribute('position')
  geo.computeBoundingBox()
  const size = geo.boundingBox!.getSize(new THREE.Vector3()).multiply(scale)
  const long = size.x > size.y && size.x > size.z ? 0 : size.y > size.z ? 1 : 2
  const uv = new Float32Array(pos.count * 2)
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const e = new THREE.Vector3()
  const f = new THREE.Vector3()
  for (let i = 0; i < pos.count; i += 3) {
    v.forEach((p, k) => p.fromBufferAttribute(pos, i + k).multiply(scale))
    f.copy(v[1]).sub(v[0]).cross(e.copy(v[2]).sub(v[0]))
    const n = [Math.abs(f.x), Math.abs(f.y), Math.abs(f.z)]
    const face = n[0] > n[1] && n[0] > n[2] ? 0 : n[1] > n[2] ? 1 : 2
    const axes = [0, 1, 2].filter((a) => a !== face)
    if (axes[1] === long) axes.reverse()
    v.forEach((p, k) => {
      uv[(i + k) * 2] = p.getComponent(axes[0]) * 0.7
      uv[(i + k) * 2 + 1] = p.getComponent(axes[1]) * 0.7
    })
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}

export interface Part { kind: Stuff; geo: THREE.BufferGeometry }

export class Sculpt {
  private piles = new Map<Stuff, THREE.BufferGeometry[]>()
  private base = new THREE.Matrix4()
  private dice = random(7)

  add(kind: Stuff, color: string, geo: THREE.BufferGeometry, { p = [0, 0, 0], r = [0, 0, 0], s = 1, vary = 0 }: Put = {}) {
    const part = new THREE.BufferGeometry()
    part.setAttribute('position', geo.getAttribute('position').clone())
    part.setAttribute('normal', geo.getAttribute('normal').clone())
    const scale = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)
    wrapUv(part, scale)
    part.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), scale))
    part.applyMatrix4(this.base)
    const tone = new THREE.Color(color).multiplyScalar(1 + (this.dice() - 0.5) * vary)
    const nor = part.getAttribute('normal')
    const colors = new Float32Array(nor.count * 3)
    for (let i = 0; i < nor.count; i++) {
      const up = nor.getY(i)
      const k = up > 0 ? 1 + up * 0.08 : 1 + up * 0.3
      colors[i * 3] = tone.r * k
      colors[i * 3 + 1] = tone.g * k
      colors[i * 3 + 2] = tone.b * (up < 0 ? k * (1 - up * 0.1) : k)
    }
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    if (!this.piles.has(kind)) this.piles.set(kind, [])
    this.piles.get(kind)!.push(part)
    return this
  }

  within(put: Put, draw: () => void) {
    const before = this.base.clone()
    const { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = put
    const scale = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)
    this.base.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), scale))
    draw()
    this.base = before
    return this
  }

  parts(fade = 0): Part[] {
    return [...this.piles].map(([kind, list]) => {
      const geo = mergeGeometries(list)
      if (fade) {
        const pos = geo.getAttribute('position')
        const col = geo.getAttribute('color')
        for (let i = 0; i < pos.count; i++) {
          const t = Math.min(1, Math.max(0, pos.getY(i) / fade))
          const k = 0.74 + 0.3 * Math.sqrt(t)
          col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * (k + (1 - t) * 0.05))
        }
      }
      return { kind, geo }
    })
  }

  done(stuff: Record<Stuff, THREE.Material>, fade = 0, shadow = true) {
    const group = new THREE.Group()
    for (const { kind, geo } of this.parts(fade)) {
      const mesh = new THREE.Mesh(geo, stuff[kind])
      mesh.castShadow = shadow && kind !== 'glow'
      mesh.receiveShadow = shadow
      group.add(mesh)
    }
    return group
  }
}

export const dye = (draw: (s: Sculpt, color: string) => void, fade = 0): Part[] => {
  const [dark, light] = ['#000000', '#ffffff'].map((color) => {
    const s = new Sculpt()
    draw(s, color)
    return s.parts(fade)
  })
  return dark.map(({ kind, geo }, i) => {
    const [a, b] = [geo.getAttribute('color'), light[i].geo.getAttribute('color')]
    const team = new Float32Array(a.count)
    for (let v = 0; v < a.count; v++) team[v] = Math.max(0, b.getX(v) - a.getX(v))
    geo.setAttribute('team', new THREE.BufferAttribute(team, 1))
    return { kind, geo }
  })
}
