import * as THREE from 'three'
import type { Decor, Spot, Street } from '../../../shared/town'
import { decorLimits, goodOf } from '../../../shared/shop'
import { leftOf, roomFor } from '../state/purse'
import { ownerAt } from '../state/town'
import { clearPlan, seatAll, settleSpots, trayOf } from './homes'
import { type Plan, type Rect, buildAt, cellAt, cell, cellsOf, cols, decors, inside, key, landing, middle, now, place, placed, putAway, room, rows, sizeOf, spotOf, streets, taken } from './plan'
import { type V2, isMesh } from './style/shapes'
import { ghost, laneOf } from './village'

export type Tool = 'move' | 'street' | 'decor' | 'erase'
export type Brush = 'thin' | 'wide' | 'area'
type Mark = { i: number; j: number; ok: boolean; gone?: boolean }
/** A name to show over a building or an empty place. */
export interface Label { ref: string; x: number; z: number; note: string; ok: boolean }

const copy = (plan: Plan): Plan => ({
  roads: new Map(plan.roads), decor: new Map(plan.decor), homes: plan.homes.map((h) => ({ ...h })), spots: new Map([...plan.spots].map(([k, s]) => [k, { ...s }])),
  auto: plan.auto, own: plan.own, fed: new Set(plan.fed), away: new Set(plan.away),
  sites: Object.fromEntries(Object.entries(plan.sites).map(([k, s]) => [k, { ...s }])) as Plan['sites']
})
const most = 6000
const colors = { good: new THREE.Color('#ffdf3d'), bad: new THREE.Color('#ff4a3a'), gone: new THREE.Color('#ff9a1f') }
const noteOf = (marks: Mark[]) => {
  if (marks.some(({ ok }) => !ok)) return 'No room here'
  const cells = marks.filter(({ gone }) => gone).map(({ i, j }) => key(i, j))
  const things = cells.flatMap((k) => now.plan.decor.get(k) ?? [])
  const list = [cells.some((k) => now.plan.roads.has(k)) ? 'street' : '', things.length > 1 ? `${things.length} decorations` : things.length ? decors[things[0]] : ''].filter(Boolean)
  return list.length ? `Removes: ${list.join(', ')}` : ''
}
const full = (item: Decor) => (goodOf(item) ? `The town is full: ${decorLimits.shop} things from the Shop. Erase one to place another.` : `The town is full: ${decorLimits.free} simple decorations. Erase one to place another.`)

export class Design {
  root = new THREE.Group()
  tool: Tool = 'move'
  street: Street = 'cobble'
  decor: Decor = 'oak'
  brush: Brush = 'wide'
  picked: string | null = null
  note = ''
  grab: string | null = null
  over: string | null = null
  onBuild: () => void = () => {}
  onState: () => void = () => {}
  private past: Plan[] = []
  private next: Plan[] = []
  private busy = taken(now.plan)
  private cells: THREE.InstancedMesh
  private free = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.7, 3.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.32, depthWrite: false }), room)
  private stroke: { from: V2; last: V2; cells: Map<number, V2> } | null = null
  private carry: { ref: string; from: V2; spot: Spot; to: Spot; ok: boolean; note: string; body: THREE.Group; moved: boolean } | null = null
  private hand: { ref: string; spot: Spot; ok: boolean; note: string; body: THREE.Group } | null = null
  private landing = false

  constructor() {
    const points: number[] = []
    const [w, d] = [(cols * cell) / 2, (rows * cell) / 2]
    for (let i = 0; i <= cols; i++) points.push(i * cell - w, 0.07, -d, i * cell - w, 0.07, d)
    for (let j = 0; j <= rows; j++) points.push(-w, 0.07, j * cell - d, w, 0.07, j * cell - d)
    const lines = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
    this.cells = new THREE.InstancedMesh(new THREE.PlaneGeometry(cell * 0.92, cell * 0.92).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.62, depthWrite: false }), most)
    this.cells.frustumCulled = false
    this.cells.count = 0
    this.cells.renderOrder = 3
    this.free.frustumCulled = false
    this.root.add(this.free, new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.36, depthWrite: false })), this.cells)
    this.root.visible = false
  }

  get canUndo() { return this.past.length > 0 }
  get canRedo() { return this.next.length > 0 }
  get held() { return this.hand?.ref ?? null }
  get tray() { return trayOf(now.plan) }
  /** Whose place it is: what you drag or hold, else what the mouse is over and what you clicked. */
  get labels(): Label[] {
    const { carry, hand } = this
    if (carry?.moved) return [{ ref: carry.ref, x: carry.to.x, z: carry.to.z, note: carry.note, ok: carry.ok }]
    if (hand?.body.visible) return [{ ref: hand.ref, x: hand.spot.x, z: hand.spot.z, note: hand.note, ok: hand.ok }]
    return [...new Set([this.over, this.picked])].filter((ref) => ref !== null && placed(now.plan, ref)).map((ref) => ({ ref: ref!, x: spotOf(now.plan, ref!).x, z: spotOf(now.plan, ref!).z, note: '', ok: true }))
  }

  start() {
    this.busy = taken(now.plan)
    this.root.visible = true
    this.use('move')
  }

  stop() {
    this.drop()
    this.picked = this.over = null
    this.root.visible = false
  }

  sync() {
    this.busy = taken(now.plan)
    this.check()
    this.rest()
    this.onState()
  }

  use(tool: Tool) {
    this.drop()
    this.tool = tool
    this.picked = null
    this.rest()
    this.onState()
  }

  refAt([x, z]: V2) {
    const [i, j] = cellAt(x, z)
    return inside(i, j) ? this.busy.get(key(i, j)) ?? null : null
  }

  press(at: V2, ref: string | null) {
    if (this.tool === 'move') {
      if (this.hand && !ref) {
        this.landing = true
        this.aim(at)
        return true
      }
      this.drop()
      this.picked = ref
      this.onState()
      this.rest()
      if (!ref) return false
      const spot = spotOf(now.plan, ref)
      const body = ghost(ref)
      body.rotation.y = (spot.turn * Math.PI) / 2
      body.visible = false
      this.root.add(body)
      this.carry = { ref, from: at, spot, to: { ...spot }, ok: true, note: '', body, moved: false }
      return true
    }
    this.stroke = { from: at, last: at, cells: new Map() }
    this.drag(at)
    return true
  }

  drag(at: V2) {
    const { carry, stroke } = this
    if (this.landing) return this.aim(at)
    if (carry) {
      const near = (v: number) => Math.round(v / cell) * cell
      const [x, z] = [near(carry.spot.x + at[0] - carry.from[0]), near(carry.spot.z + at[1] - carry.from[1])]
      carry.moved ||= x !== carry.spot.x || z !== carry.spot.z
      if (!carry.moved) return
      const marks = landing(now.plan, carry.ref, x, z, this.busy)
      Object.assign(carry.to, { x, z })
      carry.ok = marks.every((m) => m.ok)
      carry.note = noteOf(marks)
      carry.body.visible = true
      carry.body.position.set(x, 0.15, z)
      return this.paint(marks)
    }
    if (!stroke) return
    if (this.tool === 'street') {
      stroke.cells.clear()
      const [a, b] = cellAt(...stroke.from)
      const far = ([i, j]: V2) => Math.hypot(i - a, j - b)
      for (const c of this.line(stroke.from, at).sort((one, two) => far(one) - far(two))) stroke.cells.set(key(...c), c)
    } else {
      const steps = Math.max(1, Math.ceil(Math.hypot(at[0] - stroke.last[0], at[1] - stroke.last[1])))
      for (let n = 0; n <= steps; n++) for (const c of this.stamp([stroke.last[0] + ((at[0] - stroke.last[0]) * n) / steps, stroke.last[1] + ((at[1] - stroke.last[1]) * n) / steps])) stroke.cells.set(key(...c), c)
      stroke.last = at
    }
    this.paint(this.marks([...stroke.cells.values()]))
  }

  release() {
    const { carry, stroke } = this
    if (this.landing) return this.land()
    this.cancel()
    if (carry?.moved && carry.ok) this.change((plan) => buildAt(plan, carry.ref, carry.to))
    else if (stroke) {
      const cells = [...stroke.cells.values()].filter(([i, j]) => this.can(i, j)).map(([i, j]) => key(i, j))
      const { tool, street, decor } = this
      const put = this.supply(cells)
      const fresh = put?.cells ?? cells
      if (fresh.length) this.change((plan) => {
        if (tool === 'erase') for (const k of fresh) {
          const ref = this.busy.get(k)
          if (ref) putAway(plan, ref)
        }
        for (const k of fresh) {
          if (tool === 'decor') plan.decor.set(k, decor)
          else plan.decor.delete(k)
          if (tool === 'street') plan.roads.set(k, street)
          if (tool === 'erase') plan.roads.delete(k)
        }
      })
      if (put?.short) this.warn(put.short === 'left' ? `No more of this: ${tool === 'street' ? streets[street] : decors[decor]}. Buy more in the Shop, or erase some.` : full(decor))
    }
    if (carry?.moved && !carry.ok) this.warn()
    this.rest()
  }

  hold(ref: string, turn = this.hand?.spot.turn ?? 0) {
    if (this.hand?.ref === ref) return
    this.use('move')
    const body = ghost(ref)
    body.rotation.y = (turn * Math.PI) / 2
    body.visible = false
    this.root.add(body)
    this.hand = { ref, spot: { x: 0, z: 0, turn }, ok: false, note: '', body }
    this.onState()
  }

  drop() {
    this.cancel()
    if (!this.hand) return
    this.strip(this.hand.body)
    this.hand = null
  }

  land(at?: V2) {
    if (at) this.aim(at)
    this.landing = false
    const { hand } = this
    if (!hand) return
    if (!hand.ok) return this.warn()
    const { ref, spot } = hand
    const line = this.tray
    const next = line[line.indexOf(ref) + 1] ?? line.find((r) => r !== ref)
    this.change((plan) => buildAt(plan, ref, spot))
    if (next) this.hold(next, spot.turn)
    else this.drop()
    this.picked = next ? null : ref
    this.rest(ref)
    this.onState()
  }

  store() {
    const { picked } = this
    if (picked && !this.carry) this.change((plan) => putAway(plan, picked))
  }

  wipe() {
    this.drop()
    this.tool = 'move'
    this.change(clearPlan)
  }

  seat() {
    this.drop()
    let left = 0
    this.change((plan) => { left = seatAll(plan) })
    return left
  }

  private aim(at: V2) {
    const { hand } = this
    if (!hand) return
    const near = (v: number) => Math.round(v / cell) * cell
    const { ref, spot, body } = hand
    Object.assign(spot, { x: near(at[0]), z: near(at[1]) })
    const marks = landing(now.plan, ref, spot.x, spot.z, this.busy)
    hand.ok = marks.every((m) => m.ok)
    hand.note = noteOf(marks)
    body.visible = true
    body.position.set(spot.x, 0.15, spot.z)
    const [i, j] = cellAt(...place(spot, [laneOf(ref), sizeOf(ref) + 1]))
    this.paint(inside(i, j) ? [...marks, { i, j, ok: hand.ok }] : marks)
  }

  private marks(cells: V2[]): Mark[] {
    const open = cells.map(([i, j]) => ({ i, j, ok: this.can(i, j) }))
    const put = this.supply(open.filter(({ ok }) => ok).map(({ i, j }) => key(i, j)))
    if (!put) return open
    const fine = new Set(put.cells)
    const same = (k: number) => (this.tool === 'street' ? now.plan.roads.get(k) === this.street : now.plan.decor.get(k) === this.decor)
    return open.map(({ i, j, ok }) => ({ i, j, ok: ok && (fine.has(key(i, j)) || same(key(i, j))) }))
  }

  private supply(cells: number[]) {
    if (this.tool === 'decor') return roomFor(this.decor, now.plan.decor, cells)
    return this.tool === 'street' ? roomFor(this.street, now.plan.roads, cells) : null
  }

  private warn(text = 'No room there. Red squares are taken.') {
    this.note = text
    this.onState()
    this.note = ''
  }

  private check() {
    if (this.picked && !placed(now.plan, this.picked)) this.picked = null
    if (this.hand && !this.tray.includes(this.hand.ref)) this.drop()
  }

  private strip(body: THREE.Group) {
    body.removeFromParent()
    body.traverse((o) => { if (isMesh(o)) o.geometry.dispose() })
  }

  cancel() {
    this.landing = false
    if (this.carry) this.strip(this.carry.body)
    this.carry = null
    this.stroke = null
  }

  hover(at: V2, ref: string | null) {
    this.over = ref
    if (this.grab && this.grab !== this.held) this.hold(this.grab)
    if (this.hand) {
      if (!ref || this.grab) return this.aim(at)
      this.hand.body.visible = false
    }
    if (this.tool === 'move') return this.rest(ref)
    this.paint(this.marks(this.tool === 'street' ? this.line(at, at) : this.stamp(at)))
  }

  turn() {
    const { picked, hand } = this
    if (hand) {
      hand.spot.turn = (hand.spot.turn + 1) % 4
      hand.body.rotation.y = (hand.spot.turn * Math.PI) / 2
      if (hand.body.visible) this.aim([hand.spot.x, hand.spot.z])
      return
    }
    if (!picked || this.carry) return
    this.change((plan) => {
      const spot = spotOf(plan, picked)
      spot.turn = (spot.turn + 1) % 4
    })
    this.rest()
  }

  repave() {
    const { street } = this
    const need = [...now.plan.roads.values()].filter((s) => s !== street).length
    const left = leftOf(street, now.plan.roads)
    if (need > left) return this.warn(`All streets need ${need} more squares of ${streets[street]}, and you have ${left} left.`)
    if (need) this.change((plan) => { for (const k of plan.roads.keys()) plan.roads.set(k, street) })
  }

  swap(plan: Plan) {
    this.drop()
    this.picked = null
    this.past.push(now.plan)
    this.next = []
    this.set(plan)
  }

  undo() { this.back(this.past, this.next) }
  redo() { this.back(this.next, this.past) }

  private back(from: Plan[], to: Plan[]) {
    if (this.carry || this.stroke || this.landing || !from.length) return
    to.push(now.plan)
    this.set(from.pop()!)
  }

  private change(edit: (plan: Plan) => void) {
    const plan = { ...copy(now.plan), auto: false }
    edit(plan)
    this.past = [...this.past.slice(-59), now.plan]
    this.next = []
    this.set(plan)
  }

  private set(plan: Plan) {
    settleSpots(plan)
    now.plan = plan
    this.busy = taken(plan)
    this.check()
    this.onBuild()
    this.rest()
    this.onState()
  }

  private can(i: number, j: number) {
    const k = key(i, j)
    if (!inside(i, j)) return false
    if (this.tool === 'erase') return now.plan.roads.has(k) || now.plan.decor.has(k) || this.busy.has(k)
    return !this.busy.has(k) && (this.tool === 'street' || !now.plan.roads.has(k))
  }

  private stamp([x, z]: V2): V2[] {
    if (this.tool === 'decor' || this.brush === 'thin') return [cellAt(x, z)]
    return cellsOf(Math.round(x / cell) * cell, Math.round(z / cell) * cell, 2)
  }

  private line(from: V2, to: V2): V2[] {
    const wide = this.brush === 'wide' ? 1 : 0
    const at = ([x, z]: V2): V2 => (wide ? [Math.round(x / cell) - 1 + cols / 2, Math.round(z / cell) - 1 + rows / 2] : cellAt(x, z))
    const [a, b] = [at(from), at(to)]
    const fill = ([x0, z0, x1, z1]: Rect) => {
      const [i0, i1, j0, j1] = [Math.max(0, Math.min(x0, x1)), Math.min(cols - 1, Math.max(x0, x1) + wide), Math.max(0, Math.min(z0, z1)), Math.min(rows - 1, Math.max(z0, z1) + wide)]
      const list: V2[] = []
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) list.push([i, j])
      return list
    }
    if (this.brush === 'area') return fill([...a, ...b])
    const flat = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1])
    const bend: V2 = flat ? [b[0], a[1]] : [a[0], b[1]]
    return [...fill([...a, ...bend]), ...fill([...bend, ...b])]
  }

  private rest(ref: string | null = null) {
    const marks: Mark[] = []
    for (const name of new Set([this.picked, ref])) if (name) {
      const { x, z } = spotOf(now.plan, name)
      for (const [i, j] of cellsOf(x, z, sizeOf(name))) marks.push({ i, j, ok: true })
      const [i, j] = cellAt(...place(spotOf(now.plan, name), [laneOf(name), sizeOf(name) + 1]))
      if (inside(i, j)) marks.push({ i, j, ok: true })
    }
    this.paint(marks)
  }

  private paint(marks: Mark[]) {
    const at = new THREE.Matrix4()
    const open = now.plan.homes.filter((_, i) => !ownerAt(i) && !now.plan.away.has(`h${i}`))
    this.free.count = open.length
    open.forEach(({ x, z }, n) => this.free.setMatrixAt(n, at.makeTranslation(x, 0.09, z)))
    this.free.instanceMatrix.needsUpdate = true
    const wipe = this.tool === 'erase'
    const stuck = this.labels.some((label) => !label.ok)
    this.cells.count = Math.min(most, marks.length)
    marks.slice(0, most).forEach(({ i, j, ok, gone }, n) => {
      const [x, z] = middle(key(i, j))
      this.cells.setMatrixAt(n, at.makeTranslation(x, 0.12, z))
      this.cells.setColorAt(n, stuck || ok === wipe ? colors.bad : gone ? colors.gone : colors.good)
    })
    this.cells.instanceMatrix.needsUpdate = true
    if (this.cells.instanceColor) this.cells.instanceColor.needsUpdate = true
  }
}
