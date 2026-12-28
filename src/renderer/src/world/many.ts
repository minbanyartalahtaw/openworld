import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { style } from './style'
import { type Part, Sculpt, detail } from './style/shapes'

export interface Item { x: number; z: number; y?: number; turn?: number; size?: number; long?: number; color?: string }
type Make = () => Part[]

const cast = new Map<string, { near: Part[]; far: Part[] }>()
const weld = (parts: Part[]) => parts.map(({ kind, geo }) => ({ kind, geo: geo.index ? geo : mergeVertices(geo, 1e-3) }))
const model = (key: string, make: Make) => {
  if (!cast.has(key)) {
    const near = weld(make())
    detail.low = true
    const far = weld(make())
    detail.low = false
    cast.set(key, { near, far })
  }
  return cast.get(key)!
}

export const shape = (draw: (s: Sculpt) => void, fade: number): Make => () => {
  const s = new Sculpt()
  draw(s)
  return s.parts(fade)
}

export class Many {
  root = new THREE.Group()
  private near: THREE.InstancedMesh[]
  private far: THREE.InstancedMesh[]
  private spots: THREE.InstancedBufferAttribute
  private tones: THREE.InstancedBufferAttribute | null = null
  private matrix = new THREE.Matrix4()
  private ball = new THREE.Sphere()
  private tone = new THREE.Color()
  private at = new THREE.Vector3()
  private spin = new THREE.Quaternion()
  private scale = new THREE.Vector3()

  constructor(key: string, make: Make, public items: Item[], private reach: number, { tint = false, shadow = true, extra = null as THREE.Mesh | null } = {}) {
    const { near, far } = model(key, make)
    const room = Math.max(1, items.length)
    this.spots = new THREE.InstancedBufferAttribute(new Float32Array(room * 16), 16)
    if (tint) this.tones = new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3)
    const build = (geo: THREE.BufferGeometry, material: THREE.Material, dark: boolean) => {
      const mesh = new THREE.InstancedMesh(geo, material, 1)
      mesh.instanceMatrix = this.spots
      mesh.instanceColor = this.tones
      mesh.frustumCulled = false
      mesh.castShadow = dark
      mesh.receiveShadow = shadow
      this.root.add(mesh)
      return mesh
    }
    this.near = near.map(({ kind, geo }) => build(geo, style.stuff[kind], shadow && kind !== 'glow'))
    this.far = far.map(({ kind, geo }) => build(geo, style.stuff[kind], shadow && kind !== 'glow'))
    if (extra) for (const list of [this.near, this.far]) {
      const mesh = build(extra.geometry, extra.material as THREE.Material, false)
      mesh.instanceColor = null
      mesh.renderOrder = 1
      list.push(mesh)
    }
  }

  show(view: THREE.Frustum | null, low: boolean, skip?: (i: number) => boolean) {
    let n = 0
    this.items.forEach((item, i) => {
      const { x, z, y = 0, turn = 0, size = 1, long = 1, color } = item
      if (skip?.(i)) return
      this.ball.center.set(x, this.reach * 0.6 * size, z)
      this.ball.radius = this.reach * size * Math.max(1, long)
      if (view && !view.intersectsSphere(this.ball)) return
      this.spin.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, turn)
      this.matrix.compose(this.at.set(x, y, z), this.spin, this.scale.set(size * long, size, size)).toArray(this.spots.array, n * 16)
      if (this.tones && color) this.tone.set(color).toArray(this.tones.array, n * 3)
      n++
    })
    this.spots.needsUpdate = true
    if (this.tones) this.tones.needsUpdate = true
    for (const [list, on] of [[this.near, !low], [this.far, low]] as [THREE.InstancedMesh[], boolean][]) for (const mesh of list) {
      mesh.visible = on && n > 0
      mesh.count = n
    }
  }

  end() {
    this.root.removeFromParent()
    for (const mesh of [...this.near, ...this.far]) mesh.dispose()
  }
}
