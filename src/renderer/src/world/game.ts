import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { type Walk, textSizes } from '../../../shared/agent-events'
import type { Time } from '../../../shared/town'
import { statusWords } from '../state/live'
import { brains } from '../state/mind'
import { type Resident, clock, mine, ownerAt, residents } from '../state/town'
import { Design } from './design'
import { type Item, Many } from './many'
import { Pace } from './pace'
import { sites } from './plan'
import { type Room, buildRoom } from './rooms'
import { type Person, style } from './style'
import { player } from './style/looks'
import { type V2, Sculpt, isMesh, random } from './style/shapes'
import { Sky, daylight, paintPools } from './time'
import { type Place, Village, signOf } from './village'

export type Scene = 'village' | 'room'
export const twice = 450
export interface Pick { kind: 'person' | 'place' | 'thing'; id: string }

interface Mover { person: Person; look: Resident; path: V2[]; spot: string; seat: number; left: number; stuck: number; side: number; dice: () => number; tag: Tag; item: Item; trip: Trip }
/** Where an agent goes because of its work: whom it still visits, and whose answers it waits for there. */
interface Trip { next: string[]; waits: Set<string>; out: boolean; rest: number }
const noTrip = (): Trip => ({ next: [], waits: new Set(), out: false, rest: 0 })
interface Tag { el: HTMLElement; name: HTMLElement; note: HTMLElement; at: () => THREE.Vector3; where: Scene; pick: Pick | undefined }

/** What an agent does for you. Everything else it does, such as walking around, counts as resting. */
export type Job = 'wait' | 'work' | 'alert' | 'stuck'
export const statusText: Record<'idle' | Job, string> = {
  idle: statusWords.idle, work: statusWords.thinking, alert: statusWords.needs_user, wait: statusWords.queued, stuck: statusWords.error
}
const yaw = Math.PI / 4
const pitch = 0.74
const apart = 0.95

const light = (scene: THREE.Scene, renderer: THREE.WebGLRenderer) => {
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.32
  pmrem.dispose()
  const sun = new THREE.DirectionalLight('#fff0cf', 2.05)
  const dome = new THREE.HemisphereLight('#d9f0ff', '#c9a56a', 1.15)
  scene.add(sun, sun.target, dome)
  return { sun, dome }
}

export const makeShooter = () => {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(176, 176)
  const scene = new THREE.Scene()
  light(scene, renderer).sun.position.set(-3, 5, 5)
  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 60)
  const draw = (thing: THREE.Object3D, middle: THREE.Vector3, reach: number, high = 1.3) => {
    scene.add(thing)
    camera.position.set(middle.x + reach * 1.4, middle.y + reach * high, middle.z + reach * 5.4)
    camera.lookAt(middle)
    daylight(style.stuff.glow, () => renderer.render(scene, camera))
    scene.remove(thing)
  }
  const shoot = (...shot: Parameters<typeof draw>) => {
    draw(...shot)
    return renderer.domElement.toDataURL()
  }
  const frame = (w: number, h: number) => {
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  return {
    icon: (carve: (s: Sculpt) => void) => {
      const s = new Sculpt()
      carve(s)
      const thing = s.done(style.stuff, 0, false)
      const ball = new THREE.Box3().setFromObject(thing).getBoundingSphere(new THREE.Sphere())
      return shoot(thing, ball.center, ball.radius * 1.03)
    },
    view: (thing: THREE.Object3D, reach: number) => {
      frame(480, 330)
      const picture = shoot(thing, new THREE.Vector3(), reach, 4.2)
      frame(176, 176)
      return picture
    },
    face: (person: Person) => shoot(person.root, new THREE.Vector3(0, 1.72, 0), 1),
    figure: (person: Person) => shoot(person.root, new THREE.Vector3(0, 1.35, 0), 1.75),
    portrait: (person: Person) => shoot(person.root, new THREE.Vector3(0, 1.36, 0), 1.48),
    /** Draws a character as large as the canvas, turned by `angle`. */
    stage: (person: Person, angle: number, to: HTMLCanvasElement) => {
      const [w, h] = [to.clientWidth, to.clientHeight]
      const pen = to.getContext('2d')
      if (!w || !h || !pen) return
      frame(w, h)
      person.root.rotation.y = angle
      draw(person.root, new THREE.Vector3(0, 1.36, 0), Math.max(1.5, (1.25 * h) / w), 1.1)
      const sheet = renderer.domElement
      to.width = sheet.width
      to.height = sheet.height
      pen.drawImage(sheet, 0, 0)
      frame(176, 176)
    },
    sharpen: () => renderer.setPixelRatio(2),
    end: () => renderer.dispose()
  }
}

export class Game {
  scene: Scene = 'village'
  room: Room | null = null
  onPick: (pick: Pick | null) => void = () => {}
  onCount: (working: number, needs: number) => void = () => {}
  onNear: (pick: Pick | null, name: string) => void = () => {}
  onOpen: (thing: string) => void = () => {}
  onDoor: (place: string) => void = () => {}
  onExit: () => void = () => {}
  design = new Design()
  designing = false
  private doorAt = ''
  private renderer: THREE.WebGLRenderer
  private world = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(19, 1, 8, 700)
  private sun: THREE.DirectionalLight
  private sky: Sky
  private village = new Village()
  private crowd: Many[] = []
  private me = style.makePerson(style.player(mine.hero))
  private path: V2[] = []
  private mine = { stuck: 0, side: 1 }
  private movers: Mover[] = []
  private jobs = new Map<string, Job>()
  /** The channel an agent works in, when it is not at its own desk. */
  private posts = new Map<string, string>()
  private live = new Set<Mover>()
  private sorted = 9
  private guest: Person | null = null
  private guestPath: V2[] = []
  private leaving = false
  private outside: V2 = [0, 0]
  private floor: THREE.Mesh
  private names: Tag[] = []
  private tags: Tag[] = []
  private focus = new THREE.Vector3(0, 0, 3)
  private zoom = 1.05
  private glide: { x: number; z: number; zoom: number } | null = null
  private follow = false
  private down: { x: number; y: number; moved: boolean; at: THREE.Vector3; hand: number; tool: boolean } | null = null
  private keys = new Set<string>()
  private picked: Pick | null = null
  private hover: Pick | null = null
  private near: Pick | null = null
  private ring: THREE.Mesh
  private flag: THREE.Mesh
  private flagAge = 9
  private pickAge = 9
  private tap = { id: '', at: 0, x: 0, y: 0 }
  private last = performance.now()
  private counted = ''
  private terminals = new Set<string>()
  /** What glows, and until when. */
  private glowing = new Map<string, number>()
  private seen = ''
  private rect = { w: 1, h: 1 }
  private pace = new Pace()
  private timer = 0
  /** True while another view is open, so nothing has to be drawn. */
  private resting = false
  private tick = 0
  /** Whether an agent walks where the camera can see it. */
  private strolling = false
  private quality = { share: 1, frames: 0, since: 0, calm: 0 }

  constructor(private canvas: HTMLCanvasElement, private layer: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.setPixelRatio(this.sharp)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    const { sun, dome } = light(this.world, this.renderer)
    this.sun = sun
    this.sky = new Sky(this.world, sun, dome, style.stuff.glow)
    this.sky.onTurn = () => this.shade()
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(4096, 4096)
    this.sun.shadow.normalBias = 0.05
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.radius = 3
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7cc4ec', roughness: 1 }))
    this.floor.receiveShadow = true
    this.sky.back = (this.floor.material as THREE.MeshStandardMaterial).color
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.86, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }))
    this.flag = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }))
    this.world.add(this.sky.root, this.village.root, this.floor, this.ring, this.flag, this.me.root, this.design.root)
    this.design.onBuild = () => this.remake()
    const { at: [x, z], door }: { at: V2; door: V2 } = this.placeOf('mine') ?? { at: [0, 0], door: [0, 4] }
    const start = this.village.walk.nearest([door[0] + 0.6, door[1] + 1])
    this.me.root.position.set(start[0], 0, start[1])
    this.focus.set(x, 0, z + 2)
    this.me.root.scale.setScalar(0.92)
    this.me.facing = this.me.root.rotation.y = 0.8
    this.tag(player.name, 'person', () => this.over(this.me), 'village', { kind: 'person', id: 'player' })
    this.fill()
    this.listen()
    this.show('village')
    document.addEventListener('visibilitychange', () => this.queue())
    for (const name of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown', 'resize']) addEventListener(name, () => this.wake(), { capture: true, passive: true })
    this.queue()
  }

  get places() { return this.village.town.places }
  get town() { return this.village.town }
  private get grid() { return this.room?.walk ?? this.village.walk }
  private get best() { return Math.min(devicePixelRatio, 1.75 * textSizes[brains.settings.text]) }
  private get sharp() { return this.best * { auto: this.quality.share, low: 0.6, high: 1 }[brains.settings.picture] }
  private get small() { return this.zoom > 1.65 }

  dressUp() {
    const old = this.me
    this.me = style.makePerson(style.player(mine.hero))
    this.me.root.position.copy(old.root.position)
    this.me.root.rotation.copy(old.root.rotation)
    this.me.root.scale.copy(old.root.scale)
    this.me.root.visible = old.root.visible
    Object.assign(this.me, { facing: old.facing, mood: old.mood })
    old.root.parent?.add(this.me.root)
    old.root.removeFromParent()
    this.wake()
  }

  private over(person: Person) {
    return person.root.position.clone().add(new THREE.Vector3(0, person.height * 0.92 + 0.1, 0))
  }

  private placeOf(id: string) {
    return this.places.find((p) => p.id === id)
  }

  private mover(id: string) {
    return this.movers.find((m) => m.look.id === id)
  }

  private tag(title: string, kind: string, at: () => THREE.Vector3, where: Scene, pick?: Pick, text = '') {
    const el = document.createElement('div')
    el.className = `tag ${kind}`
    const name = document.createElement('b')
    name.textContent = title
    const note = document.createElement('span')
    note.textContent = text
    el.append(name, note)
    if (pick?.kind === 'place') {
      const tip = document.createElement('em')
      tip.textContent = kind.includes('meeting') ? 'Double click to open' : 'Double click to go in'
      el.append(tip)
    }
    this.layer.append(el)
    const tag: Tag = { el, name, note, at, where, pick }
    this.tags.push(tag)
    return tag
  }

  private untag(gone: (tag: Tag) => boolean) {
    this.tags = this.tags.filter((tag) => {
      if (!gone(tag)) return true
      tag.el.remove()
      return false
    })
  }

  private fill(fresh = false) {
    const stay = new Map(fresh ? [] : this.movers.map((m) => [m.look.id, m]))
    this.movers.forEach((m) => m.person.root.removeFromParent())
    this.live.clear()
    this.sorted = 9
    this.untag((tag) => tag.where === 'village' && tag.pick !== undefined && tag.pick.id !== 'player')
    this.crowd.forEach((c) => c.end())
    this.movers = residents.filter((r) => this.placeOf(`home-${r.id}`)).map((look) => {
      const i = look.slot
      const old = stay.get(look.id)
      const person = style.makePerson(look)
      person.root.scale.setScalar(0.92)
      const home = this.placeOf(`home-${look.id}`)!
      const was = old && this.placeOf(old.spot)?.channel
      const own = was ? was.members.indexOf(look.id) : old?.seat ?? 0
      const kept = old && this.placeOf(old.spot) && own > -1
      const moved = old && (!kept || was)
      const [spot, seat] = old ? (kept ? [old.spot, own] : [home.id, 0]) : [home.id, 0]
      const at: V2 = old ? this.village.walk.nearest([old.person.root.position.x, old.person.root.position.z]) : this.stand(spot, seat)
      person.root.position.set(at[0], 0, at[1])
      person.mood = old?.person.mood ?? 'idle'
      person.facing = old?.person.facing ?? 0
      const pick: Pick = { kind: 'person', id: look.id }
      const tag = this.tag(look.name, 'person', () => this.over(person), 'village', pick)
      tag.el.style.setProperty('--team', look.color)
      const m: Mover = { person, look, path: old?.path ?? [], spot, seat, left: old?.left ?? 4 + (i % 50) * 1.3, stuck: 0, side: old?.side ?? 1, dice: old?.dice ?? random(i * 13 + 3), tag, item: { x: 0, z: 0, size: 0.92, color: look.color }, trip: old?.trip ?? noTrip() }
      if (moved) this.route(m)
      else if (!m.path.length) this.settle(m)
      person.root.rotation.y = person.facing
      return m
    })
    this.crowd = [...new Set(this.movers.map((m) => m.look.kind))].map((kind) => {
      const some = this.movers.filter((m) => m.look.kind === kind)
      const many = new Many(`person-${kind}`, () => style.statue(some[0].look), some.map((m) => m.item), 1.6, { tint: true, shadow: false, extra: style.blobShadow })
      this.village.root.add(many.root)
      return many
    })
    this.signs()
  }

  private signs() {
    for (const p of this.places) this.tag(p.name, p.owner ? 'place' : p.channel ? 'place shared meeting' : 'place shared', () => new THREE.Vector3((p.channel ? p.door : p.at)[0], p.top, (p.channel ? p.door : p.at)[1]), 'village', { kind: 'place', id: p.id }, p.owner ? '' : this.notice(p)).el.style.setProperty('--team', p.channel?.color ?? '#ffffff')
  }

  private notice(p: Place) {
    const last = p.channel?.last
    return last ? `${last.name}: ${last.text}` : p.about
  }

  /** Something was said in a channel: its sign shows it. */
  renote(id: string) {
    const place = this.placeOf(id)
    const tag = this.tags.find((t) => t.pick?.kind === 'place' && t.pick.id === id)
    if (place && tag) tag.note.textContent = this.notice(place)
  }

  gather(id: string) {
    const place = this.placeOf(id)
    if (!place?.channel || this.designing) return false
    place.channel.members.forEach((member, seat) => {
      const m = this.mover(member)
      if (!m || this.isBusy(member)) return
      m.left = 45 + seat * 2
      if (m.spot === id && m.seat === seat) return
      Object.assign(m, { spot: id, seat })
      this.route(m)
    })
    return true
  }

  rebuild(fresh = false) {
    this.village.end()
    this.village = new Village()
    this.world.add(this.village.root)
    this.fill(fresh)
    const at = this.room ? this.outside : ([this.me.root.position.x, this.me.root.position.z] as V2)
    const safe = this.village.walk.nearest(at)
    if (this.room) this.outside = safe
    else {
      this.path = []
      this.me.root.position.set(safe[0], 0, safe[1])
    }
  }

  private remake() {
    this.village.end()
    this.village = new Village()
    this.world.add(this.village.root)
    this.untag((tag) => tag.pick?.kind === 'place')
    this.signs()
    this.kindle()
    this.shade()
  }

  setDesign(on: boolean) {
    if (on === this.designing) return
    this.select(null)
    this.hover = null
    this.down = null
    this.follow = false
    this.path = []
    this.keys.clear()
    if (on) {
      this.designing = true
      this.crowd.forEach((c) => c.root.removeFromParent())
      this.live.forEach((m) => m.person.root.removeFromParent())
      this.live.clear()
      if (this.near) this.onNear(null, '')
      this.near = null
      this.doorAt = String(this.placeOf('mine')?.door)
      this.design.start()
      this.glide = { x: this.focus.x, z: this.focus.z, zoom: Math.max(this.zoom, 1.6) }
    } else {
      this.design.stop()
      this.designing = false
      this.rebuild(true)
      const door = this.placeOf('mine')?.door
      if (door && String(door) !== this.doorAt) {
        const [x, z] = this.village.walk.nearest([door[0] + 0.6, door[1] + 1])
        this.me.root.position.set(x, 0, z)
        this.focus.set(x, 0, z)
      }
    }
    this.show('village')
  }

  repaint() {
    this.select(null)
    this.hover = null
    if (this.designing) {
      this.remake()
      return this.design.sync()
    }
    const { room } = this
    const { x, z } = this.me.root.position
    this.rebuild()
    if (!room) return this.show('village')
    this.enter(room.place.id)
    this.me.root.position.set(x, 0, z)
  }

  look(id: string) {
    const who = this.mover(id)?.person.root.position
    const at = this.placeOf(id)?.at ?? (who && [who.x, who.z])
    if (!at) return
    this.follow = false
    this.glide = { x: at[0], z: at[1] + 0.6, zoom: Math.min(this.zoom, 0.95) }
  }

  private get widest() {
    const { edge, north, south } = this.town
    const long = (edge * 2 + south - north) * 0.707
    const tan = Math.tan((this.camera.fov * Math.PI) / 360) * 2
    return Math.max(1.45, ((Math.max((long + 4) / this.camera.aspect, long * Math.sin(pitch) + 9) / tan / 58) / Math.max(1, 1.25 / this.camera.aspect)) * 1.12)
  }

  whole() {
    const { north, south } = this.town
    this.follow = false
    this.glide = { x: 0, z: (north + south) / 2, zoom: this.widest }
  }

  enter(id: string) {
    const place = this.placeOf(id)
    if (!place || place.channel) return
    if (this.room) this.shut()
    else this.outside = [...place.door]
    const room = (this.room = buildRoom(place))
    this.world.add(room.root)
    this.path = []
    this.me.root.position.set(room.start[0], 0, room.start[1])
    this.me.facing = this.me.root.rotation.y = Math.PI
    if (place.owner) {
      const guest = (this.guest = style.makePerson(place.owner))
      const [x, z] = this.guestSpot()
      guest.root.position.set(x, 0, z)
      this.guestPath = []
      this.settleGuest()
      guest.root.rotation.y = guest.facing
      room.root.add(guest.root)
      this.tag(place.owner.name, 'person', () => this.over(guest).add(new THREE.Vector3(0, 0.2, 0)), 'room', { kind: 'person', id: place.owner.id }).el.style.setProperty('--team', place.owner.color)
    }
    for (const thing of room.things) if (thing.name) this.tag(thing.name, 'thing', () => new THREE.Vector3(thing.at[0], thing.top, thing.at[1]), 'room', { kind: 'thing', id: thing.id })
    this.tag('Way out', 'thing', () => new THREE.Vector3(0, 0.1, 3.5), 'room')
    this.select(null)
    this.hover = null
    this.show('room')
  }

  private shut() {
    if (!this.room) return
    this.room.root.traverse((o) => { if (isMesh(o) && o.parent === this.room!.root) o.geometry.dispose() })
    this.room.root.removeFromParent()
    this.untag((tag) => tag.where === 'room')
    this.room = null
    this.guest = null
    this.guestPath = []
    this.path = []
    this.leaving = false
    this.me.root.position.set(this.outside[0], 0, this.outside[1])
    this.focus.set(this.outside[0], 0, this.outside[1])
  }

  leave() {
    if (!this.room) return
    this.shut()
    this.me.facing = this.me.root.rotation.y = 0.4
    this.zoom = Math.min(this.zoom, 1.1)
    this.glide = null
    this.select(null)
    this.hover = null
    this.show('village')
  }

  show(scene: Scene) {
    if (scene !== 'room') this.shut()
    this.scene = scene
    const inVillage = scene === 'village'
    this.village.root.visible = inVillage
    this.ring.visible = false
    this.flag.visible = true
    this.floor.visible = !inVillage
    this.floor.position.y = this.room ? -0.62 : 0
    this.world.background = new THREE.Color(inVillage ? style.palette.forest : '#7cc4ec')
    const { edge, north, south } = this.town
    const reach = inVillage ? Math.hypot(edge, (south - north) / 2) + 5 : 9
    this.sun.target.position.set(0, 0, inVillage ? (north + south) / 2 : 0)
    this.sun.target.updateMatrixWorld()
    this.kindle()
    this.light()
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 260 })
    this.sun.shadow.camera.updateProjectionMatrix()
    this.shade()
  }

  setTime(time: Time) {
    clock.time = time
    this.light()
  }

  private light() {
    const time = !this.designing ? clock.time : 'afternoon'
    document.body.dataset.sky = time
    this.sky.aim(time, this.room ? 'room' : 'town')
  }

  private shine(done = false) {
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.sky.way(done), this.scene === 'village' ? 2.8 : 1)
  }

  private kindle() {
    const { room, village, town: { edge, north, south } } = this
    if (room) {
      const reach = room.wide / 2
      paintPools([-12, -10, 12, 10], [{ x: 0, z: -1.5, r: reach * 1.5, power: 0.5 }, { x: 0, z: 0.5, r: 5, power: 0.3 }, ...(room.lamp ? [{ x: room.lamp[0], z: room.lamp[1], r: 5, power: 0.6 }] : [])])
      this.sky.furnish(room.lamp ? [[room.lamp[0], 1.85, room.lamp[1]]] : [], [])
      return
    }
    paintPools([-edge - 6, north - 6, edge + 6, south + 6], village.pools)
    this.sky.furnish(village.lamps, village.stacks)
  }

  private shade() {
    this.shine(true)
    const people = [this.me, ...(this.guest ? [this.guest] : []), ...[...this.live].map((m) => m.person)].map((p) => p.root)
    people.forEach((r) => { r.visible = false })
    this.crowd.forEach((c) => { c.root.visible = false })
    if (this.scene === 'village') this.village.show(null, true)
    this.renderer.shadowMap.needsUpdate = true
    this.aim(0)
    this.renderer.render(this.world, this.camera)
    people.forEach((r) => { r.visible = true })
    this.crowd.forEach((c) => { c.root.visible = true })
    this.me.root.visible = !this.designing
    this.shine()
    this.seen = ''
  }

  select(pick: Pick | null) {
    this.picked = pick
    this.pickAge = 0
    this.onPick(pick)
  }

  statusOf(id: string): 'idle' | Job {
    return this.jobs.get(id) ?? 'idle'
  }

  /** An agent uses its bookshelf or its star board: the thing glows for a moment, or the house when you are outside. */
  glow(agent: string, thing: string) {
    const inHere = this.room?.place.owner?.id === agent
    this.glowing.set(inHere ? `thing ${thing}` : `place home-${agent}`, performance.now() + 2600)
    this.wake()
    // One more picture without the glow, when nothing else moves by then.
    setTimeout(() => this.wake(), 2700)
  }

  /**
   * An agent starts or ends something for you. It goes to its desk for that, or to the channel `post`,
   * and walks around again afterwards.
   */
  setJob(id: string, job: Job | null, post: string | null = null) {
    if ((this.jobs.get(id) ?? null) === job && (!job || (this.posts.get(id) ?? null) === post)) return
    if (job && post) this.posts.set(id, post)
    else this.posts.delete(id)
    if (job) this.jobs.set(id, job)
    else this.jobs.delete(id)
    if (this.guest?.look.id === id) this.moveGuest()
    const m = this.mover(id)
    if (!m) return
    m.left = (this.placeOf(m.spot)?.channel ? 30 : 6) + m.dice() * 8
    if (this.isBusy(id) && !m.trip.next.length) this.toPost(m)
    if (!m.path.length) this.settle(m)
    this.wake()
  }

  setTerminal(id: string, on: boolean) {
    if (this.terminals.has(id) === on) return
    if (on) this.terminals.add(id)
    else this.terminals.delete(id)
    this.wake()
  }

  /** The place where an agent works right now. */
  private postOf({ look: { id } }: Mover): [string, number] {
    const post = this.posts.get(id)
    const seat = post ? this.placeOf(post)?.channel?.members.indexOf(id) ?? -1 : -1
    return post && seat > -1 ? [post, seat] : [`home-${id}`, 0]
  }

  private toPost(m: Mover) {
    const [spot, seat] = this.postOf(m)
    m.trip.out = false
    if (m.spot === spot && m.seat === seat) return false
    Object.assign(m, { spot, seat })
    this.route(m)
    return true
  }

  /** An agent goes somewhere because of its work. This is only a picture: nothing waits until it has arrived. */
  errand({ from, to, purpose }: Walk) {
    if (this.designing) return
    if (purpose === 'meeting') {
      const m = this.mover(from)
      const seat = this.placeOf(to)?.channel?.members.indexOf(from) ?? -1
      if (!m || seat < 0 || this.isBusy(from)) return
      m.left = 45
      if (m.spot !== to || m.seat !== seat) {
        Object.assign(m, { spot: to, seat })
        this.route(m)
      }
    } else if (purpose === 'deliver') {
      const trip = this.mover(from)?.trip
      if (!trip || !this.placeOf(`home-${to}`)) return
      if (!trip.next.includes(to)) trip.next.push(to)
      trip.waits.add(to)
    } else this.mover(to)?.trip.waits.delete(from)
    this.wake()
  }

  /** Nobody waits any longer for an agent that is not in `waitsFor`, so those who did can go home. */
  recall(waitsFor: (id: string) => string[]) {
    for (const m of this.movers) if (m.trip.waits.size) {
      const on = waitsFor(m.look.id)
      for (const id of m.trip.waits) if (!on.includes(id)) m.trip.waits.delete(id)
    }
    this.wake()
  }

  /** The next house of an agent's trip. It stands beside the door, or at it when somebody is there already. */
  private travel(m: Mover) {
    const spot = `home-${m.trip.next.shift()}`
    const taken = (seat: number) => this.movers.some((o) => o !== m && o.spot === spot && o.seat === seat)
    const seat = !this.placeOf(spot) ? 0 : !taken(1) ? 1 : !taken(2) ? 2 : 0
    if (!seat) return
    Object.assign(m, { spot, seat })
    Object.assign(m.trip, { out: true, rest: 1.5 })
    this.route(m)
  }

  private isBusy(id: string) {
    const job = this.jobs.get(id)
    return job !== undefined && job !== 'stuck'
  }

  /** The desk of the room you are in. */
  private get desk() {
    return this.room!.things.find((t) => t.id === 'settings')!
  }

  private guestSpot(): V2 {
    return this.jobs.get(this.room!.place.owner!.id) === 'work' ? this.desk.spot : this.room!.host
  }

  private moveGuest() {
    const { x, z } = this.guest!.root.position
    const to = this.guestSpot()
    this.guestPath = Math.hypot(to[0] - x, to[1] - z) > 0.1 ? this.room!.walk.path([x, z], to) : []
    if (!this.guestPath.length) this.settleGuest()
  }

  private settleGuest() {
    const guest = this.guest!
    const job = this.jobs.get(guest.look.id)
    guest.mood = job === 'work' || job === 'alert' ? job : 'talk'
    guest.facing = job === 'work' ? Math.PI : 0.35
  }

  nextAlert() {
    const list = this.movers.filter((m) => this.jobs.get(m.look.id) === 'alert')
    const next = list[(list.findIndex((m) => m.look.id === this.picked?.id) + 1) % list.length]
    if (!next) return
    this.look(next.look.id)
    this.select({ kind: 'person', id: next.look.id })
  }

  private seats(spot: string): V2[] {
    return this.placeOf(spot)!.stands
  }

  private stand(spot: string, seat: number): V2 {
    return this.seats(spot)[seat] ?? this.placeOf(spot)!.door
  }

  private settle(m: Mover) {
    const { person, spot } = m
    if (this.isBusy(m.look.id)) {
      const job = this.jobs.get(m.look.id)
      person.mood = job === 'work' || job === 'alert' ? job : 'idle'
      const at = this.placeOf(spot)
      person.facing = at?.channel ? Math.atan2(at.at[0] - person.root.position.x, at.at[1] - person.root.position.z) : yaw
      return
    }
    const meet = this.placeOf(spot)
    const host = meet?.owner && meet.owner.id !== m.look.id && this.movers.find((o) => o.look.id === meet.owner!.id && o.spot === spot && !o.path.length)
    if (meet?.channel || host) {
      person.mood = 'talk'
      const [x, z] = host ? [host.person.root.position.x, host.person.root.position.z] : meet.at
      person.facing = Math.atan2(x - person.root.position.x, z - person.root.position.z)
      return
    }
    person.mood = 'idle'
    person.facing = yaw
  }

  private plan(m: Mover) {
    const home = `home-${m.look.id}`
    const friend = residents[Math.floor(m.dice() * residents.length)]
    const options = [home, home, 'mine', 'library', `home-${friend.id}`, ...this.places.filter((p) => p.channel?.members.includes(m.look.id)).map((p) => p.id)].filter((s) => s !== m.spot && this.placeOf(s))
    const spot = options[Math.floor(m.dice() * options.length)]
    m.left = 12 + m.dice() * 30
    const crew = this.placeOf(spot)?.channel?.members
    const free = this.seats(spot).map((_, s) => s).filter((s) => (spot === home ? s === 0 : !this.placeOf(spot)?.owner || s > 0) && (!crew || crew[s] === m.look.id) && !this.movers.some((o) => o !== m && o.spot === spot && o.seat === s))
    if (!free.length && m.spot === home) return
    m.spot = free.length ? spot : home
    m.seat = free.length ? free[Math.floor(m.dice() * free.length)] : 0
    this.route(m)
  }

  /** `around` also avoids everybody who stands somewhere, for an agent that got stuck behind one. */
  private route(m: Mover, around = false) {
    const { x, z } = m.person.root.position
    const still = around ? [...this.movers.filter((o) => o !== m && !o.path.length).map((o) => o.person), ...(this.path.length ? [] : [this.me])] : []
    m.path = this.village.walk.path([x, z], this.stand(m.spot, m.seat), still.map(({ root: { position: p } }): V2 => [p.x, p.z]))
    m.stuck = 0
  }

  go(to: V2) {
    const at = this.me.root.position
    this.path = this.grid.path([at.x, at.z], to)
    this.follow = false
    this.glide = null
    const end = this.path.at(-1)!
    this.flag.position.set(end[0], this.room ? 0.12 : 0.06, end[1])
    this.flagAge = 0
  }

  visit(pick: Pick) {
    const place = this.placeOf(pick.id)
    if (place) return this.go(place.door)
    const { x, z } = this.mover(pick.id)!.person.root.position
    this.beside(x, z)
  }

  private refAt(x: number, y: number) {
    const { x: gx, z: gz } = this.ground(x, y)
    const pick = this.find(x, y)
    if (!pick) return this.design.refAt([gx, gz])
    return pick.id.startsWith('home-') ? `h${this.placeOf(pick.id)!.number - 1}` : pick.id
  }

  private walk(x: number, y: number) {
    const pick = this.find(x, y)
    const at = this.ground(x, y)
    if (!pick || (!this.room && this.placeOf(pick.id)?.channel)) this.go([at.x, at.z])
    else if (this.room) this.approach(pick)
    else this.visit(pick)
  }

  findMe() {
    this.glide = null
    this.follow = true
    if (this.small) this.zoom = 1.4
  }

  private beside(x: number, z: number) {
    const me = this.me.root.position
    const gap = Math.max(0.1, Math.hypot(me.x - x, me.z - z))
    this.go([x + ((me.x - x) / gap) * 1.4, z + ((me.z - z) / gap) * 1.4])
  }

  private approach(pick: Pick) {
    if (pick.kind === 'person') {
      this.beside(this.guest!.root.position.x, this.guest!.root.position.z)
    } else {
      const me = this.me.root.position
      const things = this.room!.things.filter((t) => t.id === pick.id)
      const thing = things.sort((a, b) => Math.hypot(a.at[0] - me.x, a.at[1] - me.z) - Math.hypot(b.at[0] - me.x, b.at[1] - me.z))[0]
      this.go(thing.spot)
    }
  }

  act() {
    if (!this.near) return
    if (this.room) this.onOpen(this.near.kind === 'person' ? 'talk' : this.near.id)
    else this.onDoor(this.near.id)
  }

  private ray(x: number, y: number) {
    const caster = new THREE.Raycaster()
    caster.setFromCamera(new THREE.Vector2((x / this.rect.w) * 2 - 1, 1 - (y / this.rect.h) * 2), this.camera)
    return caster.ray
  }

  private ground(x: number, y: number) {
    return this.ray(x, y).intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3()) ?? new THREE.Vector3()
  }

  private find(x: number, y: number): Pick | null {
    let best: Pick | null = null
    const ray = this.ray(x, y)
    const people = this.designing ? [] : this.room ? (this.guest ? [this.guest] : []) : this.movers.map((m) => m.person)
    let gap = 0.95
    for (const person of people) {
      const d = ray.distanceToPoint(person.root.position.clone().setY(1))
      if (d < gap) {
        gap = d
        best = { kind: 'person', id: person.look.id }
      }
    }
    if (best) return best
    let near = Infinity
    const boxes: [Pick, V2, V2, number][] = this.room
      ? this.room.things.map((t) => [{ kind: 'thing', id: t.id }, t.at, t.half, t.top])
      : this.places.map((p) => [{ kind: 'place', id: p.id }, p.at, [p.half, p.half], p.channel ? 0.2 : p.top - 0.9])
    for (const [pick, at, half, top] of boxes) {
      const hit = ray.intersectBox(new THREE.Box3(new THREE.Vector3(at[0] - half[0], 0, at[1] - half[1]), new THREE.Vector3(at[0] + half[0], top, at[1] + half[1])), new THREE.Vector3())
      if (hit && hit.distanceTo(ray.origin) < near) {
        near = hit.distanceTo(ray.origin)
        best = pick
      }
    }
    return best
  }

  private listen() {
    const { canvas } = this
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
    canvas.addEventListener('pointerdown', (e) => {
      if (this.down) return
      const at = this.ground(e.clientX, e.clientY)
      if (!this.designing) {
        if (e.button === 2) this.walk(e.clientX, e.clientY)
        if (e.button) return
      }
      canvas.setPointerCapture(e.pointerId)
      const tool = this.designing && !e.button && this.design.press([at.x, at.z], this.refAt(e.clientX, e.clientY))
      this.down = { x: e.clientX, y: e.clientY, moved: false, at, hand: e.button, tool }
    })
    canvas.addEventListener('pointermove', (e) => {
      if (this.designing && (!this.down || this.down.tool)) {
        const { x, z } = this.ground(e.clientX, e.clientY)
        const ref = this.down ? null : this.refAt(e.clientX, e.clientY)
        if (this.down) this.design.drag([x, z])
        else this.design.hover([x, z], ref)
        canvas.style.cursor = this.design.tool === 'move' ? (this.down ? 'grabbing' : ref ? 'pointer' : 'default') : 'crosshair'
        return
      }
      if (!this.down) {
        this.hover = this.find(e.clientX, e.clientY)
        canvas.style.cursor = this.hover ? 'pointer' : 'default'
        return
      }
      if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 7) this.down.moved = true
      if (!this.down.moved || this.room) return
      canvas.style.cursor = 'grabbing'
      this.follow = false
      this.glide = null
      this.focus.add(this.down.at).sub(this.ground(e.clientX, e.clientY))
      const { edge, north, south } = this.town
      this.focus.clamp(new THREE.Vector3(-edge, 0, north), new THREE.Vector3(edge, 0, south))
      this.aim(0)
    })
    canvas.addEventListener('pointerup', (e) => {
      if (this.designing && !this.down && !e.button && this.design.grab) {
        const { x, z } = this.ground(e.clientX, e.clientY)
        this.design.land([x, z])
      }
      if (e.button !== this.down?.hand) return
      if (this.designing) {
        if (this.down.tool) this.design.release()
      } else if ((!this.down.moved || this.room)) {
        const pick = this.find(e.clientX, e.clientY)
        if (this.room) {
          if (pick) this.onOpen(pick.kind === 'person' ? 'talk' : pick.id)
        } else {
          const { id, at, x, y } = this.tap
          const again = id && id === this.picked?.id && e.timeStamp - at < twice && Math.hypot(e.clientX - x, e.clientY - y) < 14
          this.tap = { id: !again && pick?.kind === 'place' ? pick.id : '', at: e.timeStamp, x: e.clientX, y: e.clientY }
          if (again) this.onDoor(id)
          else this.select(pick)
        }
      }
      this.down = null
      canvas.style.cursor = 'default'
    })
    canvas.addEventListener('pointerleave', () => { this.design.over = null })
    canvas.addEventListener('pointercancel', () => {
      this.design.cancel()
      this.down = null
    })
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault()
      if (this.scene !== 'village') return
      this.glide = null
      this.zoom = Math.min(this.widest, Math.max(0.42, this.zoom * Math.exp(e.deltaY * 0.0011)))
    }, { passive: false })
    addEventListener('keydown', (e) => {
      if (this.resting || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || !document.querySelector<HTMLElement>('#panel')!.hidden) return
      const key = e.key.toLowerCase()
      if (this.designing) {
        if (e.ctrlKey || e.metaKey) {
          if (key !== 'z' && key !== 'y') return
          e.preventDefault()
          if (key === 'y' || e.shiftKey) this.design.redo()
          else this.design.undo()
        } else if (key === 'r' && !e.repeat) this.design.turn()
        else this.keys.add(key)
        return
      }
      if (key === 'e' && !e.repeat) {
        e.preventDefault()
        this.act()
      }
      else if (key === ' ' && !(e.target as HTMLElement).matches(':focus-visible')) {
        e.preventDefault()
        if (!this.room) this.findMe()
      }
      else this.keys.add(key)
    })
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()))
    addEventListener('blur', () => this.keys.clear())
  }

  private aim(dt: number) {
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    const { sharp } = this
    if (w !== this.rect.w || h !== this.rect.h || sharp !== this.renderer.getPixelRatio()) {
      this.renderer.setPixelRatio(sharp)
      this.rect = { w, h }
      this.renderer.setSize(w, h, false)
      this.camera.aspect = w / h
      this.camera.updateProjectionMatrix()
    }
    const tan = Math.tan((this.camera.fov * Math.PI) / 360)
    const turn = (at: THREE.Vector3, tilt: number, far: number) => {
      this.camera.position.set(at.x + Math.sin(yaw) * Math.cos(tilt) * far, at.y + Math.sin(tilt) * far, at.z + Math.cos(yaw) * Math.cos(tilt) * far)
      this.camera.lookAt(at)
    }
    if (this.room) {
      const far = Math.max(this.room.wide * 0.75 / tan / this.camera.aspect, 6 / tan / Math.max(0.5, 1 - 250 / h))
      return turn(new THREE.Vector3(-0.2, 0.75 + (2 * tan * far * 54) / h / Math.cos(0.62), -0.2), 0.62, far)
    }
    const me = this.me.root.position
    const k = 1 - Math.exp(-dt * 3.4)
    if (this.follow) this.focus.lerp(new THREE.Vector3(me.x, 0, me.z), k)
    if (this.glide) {
      this.focus.lerp(new THREE.Vector3(this.glide.x, 0, this.glide.z), k)
      this.zoom += (this.glide.zoom - this.zoom) * k
      if (Math.abs(this.zoom - this.glide.zoom) < 0.004 && Math.hypot(this.focus.x - this.glide.x, this.focus.z - this.glide.z) < 0.03) this.glide = null
    }
    turn(this.focus, pitch, 58 * this.zoom * Math.max(1, 1.25 / this.camera.aspect))
  }

  private pan(dt: number) {
    const [right, up] = [Number(this.keys.has('d')) - Number(this.keys.has('a')), Number(this.keys.has('w')) - Number(this.keys.has('s'))]
    if (!right && !up) return
    const angle = Math.atan2(right, -up) + yaw
    const { edge, north, south } = this.town
    this.glide = null
    this.focus.x = Math.max(-edge, Math.min(edge, this.focus.x + Math.sin(angle) * dt * 22 * this.zoom))
    this.focus.z = Math.max(north, Math.min(south, this.focus.z + Math.cos(angle) * dt * 22 * this.zoom))
  }

  private steer(dt: number) {
    const { me } = this
    const at = me.root.position
    const [right, up] = [Number(this.keys.has('d')) - Number(this.keys.has('a')), Number(this.keys.has('w')) - Number(this.keys.has('s'))]
    if (right || up) {
      const angle = Math.atan2(right, -up) + yaw
      const step = dt * (this.room ? 3.6 : 6.4)
      const next: V2 = [at.x + Math.sin(angle) * step, at.z + Math.cos(angle) * step]
      this.path = []
      this.follow = true
      this.glide = null
      me.facing = angle
      me.mood = 'walk'
      if (!this.room) for (const { person } of this.movers) {
        const { x, z } = person.root.position
        const gap = Math.hypot(next[0] - x, next[1] - z)
        if (gap >= apart || gap < 0.001) continue
        next[0] = x + ((next[0] - x) / gap) * apart
        next[1] = z + ((next[1] - z) / gap) * apart
      }
      if (this.grid.isOpen(next)) at.set(next[0], 0, next[1])
      else if (this.grid.isOpen([next[0], at.z])) at.x = next[0]
      else if (this.grid.isOpen([at.x, next[1]])) at.z = next[1]
    } else if (this.path.length) {
      if (this.room) this.step(me, this.path, dt * 3.6)
      else {
        this.push(me, this.path, dt * 6.4, this.mine)
        if (this.mine.stuck > 0.9) {
          const end = this.path.at(-1)!
          this.mine.stuck = 0
          this.mine.side *= -1
          this.path = Math.hypot(end[0] - at.x, end[1] - at.z) < 1.6 ? [] : this.grid.path([at.x, at.z], end)
        }
      }
    } else me.mood = 'idle'

    if (this.room && at.z > 3.1 && !this.leaving) {
      this.leaving = true
      this.onExit()
    }

    let near: Pick | null = null
    let name = ''
    let best = this.room ? 1.05 : 1.25
    const spots: [Pick, string, V2, number][] = this.room
      ? [...this.room.things.map((t) => [{ kind: 'thing', id: t.id }, t.name, t.spot, 1] as [Pick, string, V2, number]), ...(this.guest ? [[{ kind: 'person', id: this.guest.look.id }, this.guest.look.name, [this.guest.root.position.x, this.guest.root.position.z], 0.6] as [Pick, string, V2, number]] : [])]
      : this.places.map((p) => [{ kind: 'place', id: p.id }, p.name, p.door, 1])
    for (const [pick, title, [x, z], k] of spots) {
      const d = Math.hypot(x - at.x, z - at.z) * k
      if (d >= best) continue
      best = d
      near = pick
      name = title
    }
    if (near?.id !== this.near?.id) this.onNear(near, name)
    this.near = near
  }

  private step(person: Person, path: V2[], step: number) {
    const at = person.root.position
    const [x, z] = path[0]
    const gap = Math.hypot(x - at.x, z - at.z)
    person.mood = 'walk'
    if (gap <= step) {
      at.set(x, 0, z)
      path.shift()
      return !path.length
    }
    person.facing = Math.atan2(x - at.x, z - at.z)
    at.x += ((x - at.x) / gap) * step
    at.z += ((z - at.z) / gap) * step
    return false
  }

  private push(person: Person, path: V2[], step: number, state: { stuck: number; side: number }) {
    const at = person.root.position
    const last = path.length === 1
    const [tx, tz] = path[0]
    const gap = Math.hypot(tx - at.x, tz - at.z)
    person.mood = 'walk'
    if (gap <= (last ? 0.01 : 0.35)) {
      path.shift()
      return !path.length
    }
    let [dx, dz] = [(tx - at.x) / gap, (tz - at.z) / gap]
    const others = [this.me, ...this.movers.map((m) => m.person)].filter((o) => o !== person && Math.abs(o.root.position.x - at.x) < 2.4 && Math.abs(o.root.position.z - at.z) < 2.4)
    let turn = 0
    for (const o of others) {
      const [ox, oz] = [o.root.position.x - at.x, o.root.position.z - at.z]
      const [ahead, side] = [ox * dx + oz * dz, oz * dx - ox * dz]
      const far = Math.hypot(ox, oz)
      if (ahead < -0.1 || Math.abs(side) > 1.15 || far > 2.4 || far > gap + 0.9) continue
      const way = o.mood === 'walk' || Math.abs(side) < 0.15 ? state.side : side > 0 ? -1 : 1
      turn += way * Math.min(1.6, (2.4 - far) * 1.2)
    }
    if (turn) {
      const angle = Math.max(-1.45, Math.min(1.45, turn))
      ;[dx, dz] = [dx * Math.cos(angle) - dz * Math.sin(angle), dz * Math.cos(angle) + dx * Math.sin(angle)]
    }
    const go = Math.min(step, gap)
    const free = (x: number, z: number) => this.village.walk.isOpen([x, z]) && others.every((o) => {
      const { x: ox, z: oz } = o.root.position
      const next = Math.hypot(ox - x, oz - z)
      return next >= apart || next >= Math.hypot(ox - at.x, oz - at.z)
    })
    const tries = [0, 0.7, -0.7, 1.4, -1.4].map((a): V2 => [at.x + (dx * Math.cos(a) - dz * Math.sin(a)) * go, at.z + (dz * Math.cos(a) + dx * Math.sin(a)) * go])
    const next = tries.find(([x, z]) => free(x, z))
    if (next) {
      person.facing = Math.atan2(next[0] - at.x, next[1] - at.z)
      at.set(next[0], 0, next[1])
    }
    const left = Math.hypot(tx - at.x, tz - at.z)
    state.stuck = left < gap - go * 0.25 ? Math.max(0, state.stuck - go) : state.stuck + go / 5
    return false
  }

  private roam(dt: number) {
    let planned = false
    this.movers.forEach((m) => {
      if (m.path.length) {
        // Whoever is on the way because of its work hurries.
        if (this.push(m.person, m.path, dt * (m.trip.out || this.isBusy(m.look.id) ? 5.2 : 2.6), m)) this.settle(m)
        else if (m.stuck > 1 && !planned) {
          planned = true
          m.side *= -1
          this.route(m, true)
        }
        return
      }
      const { trip } = m
      if (trip.rest > 0) {
        trip.rest -= dt
        return
      }
      if (trip.next.length) {
        if (!planned) this.travel(m)
        planned = true
        return
      }
      if (this.isBusy(m.look.id) || (trip.out && !trip.waits.size)) {
        if (!planned) planned = this.toPost(m)
        return
      }
      if (trip.waits.size) return
      m.left -= dt
      if (m.left < 0 && !planned && this.picked?.id !== m.look.id) {
        planned = true
        this.plan(m)
      }
    })
  }

  private draw(dt: number) {
    this.camera.updateMatrixWorld()
    const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse))
    const { position: p } = this.camera
    const seen = [p.x, p.y, p.z, this.rect.w, this.rect.h].map((v) => v.toFixed(2)).join()
    if (seen !== this.seen) {
      this.seen = seen
      this.village.show(view, this.small)
    }
    if (this.designing) return
    this.sorted += dt
    if (this.sorted > 0.3) {
      this.sorted = 0
      const ball = new THREE.Sphere(new THREE.Vector3(), 1.4)
      const far = (m: Mover) => Math.hypot(m.person.root.position.x - this.focus.x, m.person.root.position.z - this.focus.z)
      const next = new Set(this.small ? [] : this.movers.filter((m) => view.intersectsSphere((ball.center.copy(m.person.root.position), ball))).sort((a, b) => far(a) - far(b)).slice(0, 12))
      for (const m of this.live) if (!next.has(m)) m.person.root.removeFromParent()
      for (const m of next) if (!this.live.has(m)) {
        m.person.root.rotation.y = m.person.facing
        this.village.root.add(m.person.root)
      }
      this.live = next
    }
    const spot = new THREE.Sphere(new THREE.Vector3(), 1.4)
    this.strolling = this.movers.some((m) => m.path.length && view.intersectsSphere((spot.center.copy(m.person.root.position), spot)))
    const now = performance.now() / 1000
    this.movers.forEach((m, i) => {
      if (this.live.has(m)) return m.person.tick(dt)
      const { root, mood, facing } = m.person
      Object.assign(m.item, { x: root.position.x, z: root.position.z, turn: facing, y: mood === 'walk' ? Math.abs(Math.sin(now * 11 + i)) * 0.12 : mood === 'alert' ? Math.max(0, Math.sin(now * 6.5 + i)) * 0.3 : 0 })
    })
    for (const many of this.crowd) many.show(view, this.small, (i) => this.hiddenItem(many.items[i]))
  }

  private hiddenItem(item: Item) {
    for (const m of this.live) if (m.item === item) return true
    return false
  }

  private mark(dt: number) {
    this.flagAge += dt
    const t = Math.min(1, this.flagAge / 0.6)
    this.flag.scale.setScalar(1.3 - t * 0.8)
    ;(this.flag.material as THREE.MeshBasicMaterial).opacity = 1 - t
    const target = this.picked ?? this.hover
    const place = target && this.placeOf(target.id)
    const mover = target && !this.room && this.mover(target.id)
    this.ring.visible = Boolean(place || mover)
    if (!place && !mover) return
    const [x, z] = place ? place.at : [(mover as Mover).person.root.position.x, (mover as Mover).person.root.position.z]
    this.pickAge += dt
    const pop = this.picked ? 1 + 0.4 * Math.max(0, 1 - this.pickAge / 0.25) + 0.025 * Math.sin(this.pickAge * 5) : 1
    const paint = this.ring.material as THREE.MeshBasicMaterial
    paint.color.set(this.picked ? '#ffb21e' : '#ffffff')
    paint.opacity = this.picked ? 1 : 0.6
    this.ring.position.set(x, 0.09, z)
    this.ring.scale.setScalar((place ? place.half * (place.channel ? 1.24 : 1.85) : 1) * pop)
  }

  private tune(now: number) {
    const { quality } = this
    if (brains.settings.picture !== 'auto') return
    // The calm pace says nothing about how fast this computer is, so only full speed counts.
    if (!this.pace.awake(now) || now - quality.since > 1600) Object.assign(quality, { since: now, frames: 0 })
    quality.frames++
    if (now - quality.since < 1000) return
    const rate = (quality.frames * 1000) / (now - quality.since)
    Object.assign(quality, { since: now, frames: 0 })
    quality.calm = rate > 57 ? quality.calm + 1 : 0
    const step = 0.125 / this.best
    const next = rate < 46 ? Math.max(0.75, quality.share - step) : quality.calm > 8 ? Math.min(1, quality.share + step) : quality.share
    if (next !== quality.share) Object.assign(quality, { share: next, calm: 0 })
  }

  private get moving() {
    const { x, z } = this.me.root.position
    const catching = this.follow && Math.hypot(this.focus.x - x, this.focus.z - z) > 0.02
    return Boolean(this.keys.size || this.path.length || this.guestPath.length || this.glide || this.down || this.sky.turning || this.strolling || catching)
  }

  private wake() {
    this.pace.wake(performance.now())
    if (this.timer) this.queue()
  }

  /** Stops or starts the town. Agents keep working either way. */
  rest(on: boolean) {
    this.resting = on
    this.keys.clear()
    this.pace.wake(performance.now())
    this.queue()
  }

  /** Plans the next frame. Nothing is planned while the window is hidden. */
  private queue() {
    clearTimeout(this.timer)
    cancelAnimationFrame(this.tick)
    this.timer = 0
    if (document.hidden || this.resting) return
    const ask = () => {
      this.timer = 0
      this.tick = requestAnimationFrame(this.frame)
    }
    const rest = this.pace.rest(performance.now())
    if (rest > 0) this.timer = window.setTimeout(ask, rest)
    else ask()
  }

  private frame = (now: number) => {
    if (this.pace.ready(now)) this.advance(now)
    this.queue()
  }

  private advance(now: number) {
    const dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    if (this.moving) this.pace.wake(now, 400)
    this.tune(now)
    if (this.designing) this.pan(dt)
    else this.steer(dt)
    this.me.tick(dt)
    if (this.guest && this.guestPath.length && this.step(this.guest, this.guestPath, dt * 2.6)) this.settleGuest()
    this.guest?.tick(dt)
    this.mark(dt)
    if (this.scene === 'village' && !this.designing) this.roam(dt)
    const jobs = this.movers.map((m) => this.jobs.get(m.look.id))
    const count: [number, number] = [jobs.filter((j) => j === 'work').length, jobs.filter((j) => j === 'alert').length]
    if (this.counted !== count.join()) {
      this.counted = count.join()
      this.onCount(...count)
    }
    this.aim(dt)
    this.sky.tick(dt, this.focus, this.zoom, this.canvas.height)
    this.shine()
    this.strolling = false
    if (this.scene === 'village') this.draw(dt)
    this.renderer.render(this.world, this.camera)
    this.place()
  }

  /** In Layout, the names of what the mouse is over, what you clicked and what you move. */
  private nameTags() {
    const labels = this.designing ? this.design.labels : []
    while (this.names.length < labels.length) this.names.push(this.tag('', 'whose', () => new THREE.Vector3(), 'village'))
    this.names.forEach((tag, n) => {
      const label = labels[n]
      tag.el.hidden = !label
      if (!label) return
      const { name, at, color } = signOf(label)
      if (tag.name.textContent !== name) tag.name.textContent = name
      if (tag.note.textContent !== label.note) tag.note.textContent = label.note
      tag.el.classList.toggle('no', !label.ok)
      tag.el.style.setProperty('--team', color)
      tag.at = () => at.clone()
    })
    return { tags: this.names.slice(0, labels.length), refs: labels.map(({ ref }) => (ref.startsWith('h') ? `home-${ownerAt(Number(ref.slice(1)))?.id}` : ref)) }
  }

  private place() {
    const names = this.nameTags()
    const where = this.scene
    this.layer.classList.toggle('far', where === 'village' && this.zoom > 2.4)
    const boxes: { l: number; r: number; t: number; b: number }[] = []
    const panels = names.tags.length ? [...document.querySelectorAll<HTMLElement>('.planner :is(.plate, .files, .tray)')].map((el) => ({ el, box: el.getBoundingClientRect() })) : []
    const same = (a: Pick | null, b: Pick) => a?.id === b.id && a.kind === b.kind
    const time = performance.now()
    const glows = ({ pick }: Tag) => Boolean(pick && (this.glowing.get(`${pick.kind} ${pick.id}`) ?? 0) > time)
    const lit = (tag: Tag) => Boolean(tag.pick && (same(this.hover, tag.pick) || same(this.picked, tag.pick))) || names.tags.includes(tag) || glows(tag)
    const shown = this.tags.map((tag) => {
      tag.el.classList.toggle('glow', glows(tag))
      tag.el.classList.toggle('picked', Boolean(!this.designing && tag.pick?.kind === 'place' && same(this.picked, tag.pick)))
      let wanted = tag.where === where && (tag.pick || where !== 'village' ? !(this.designing && (tag.pick?.kind === 'person' || names.refs.includes(tag.pick?.id ?? ''))) : names.tags.includes(tag))
      if (wanted && where === 'village' && !lit(tag)) {
        if (tag.pick!.kind === 'person') wanted = tag.pick!.id === 'player' || this.statusOf(tag.pick!.id) === 'alert' || this.terminals.has(tag.pick!.id) || [...this.live].some((m) => m.tag === tag)
        else wanted = tag.pick!.id in sites || tag.el.classList.contains('meeting') || (this.small || this.designing) && tag.el.classList.contains('shared')
      }
      const p = wanted ? tag.at().project(this.camera) : null
      const [x, y] = p ? [((p.x + 1) / 2) * this.rect.w, ((1 - p.y) / 2) * this.rect.h] : [0, 0]
      const hidden = !p || x < -80 || x > this.rect.w + 80 || y < (names.tags.includes(tag) ? -120 : 0) || y > this.rect.h + 40
      if (tag.el.hidden !== hidden) tag.el.hidden = hidden
      return { tag, x, y, hidden }
    }).filter((s) => !s.hidden)
    if (where === 'village' && !this.designing) for (const p of [this.me, ...[...this.live].map((m) => m.person)]) {
      const { x, z } = p.root.position
      const [head, foot] = [new THREE.Vector3(x, p.height * 0.85, z), new THREE.Vector3(x, 0, z)].map((v) => v.project(this.camera))
      const [mid, t, b] = [((head.x + 1) / 2) * this.rect.w, ((1 - head.y) / 2) * this.rect.h, ((1 - foot.y) / 2) * this.rect.h]
      boxes.push({ l: mid - (b - t) * 0.3, r: mid + (b - t) * 0.3, t: t + 6, b })
    }
    const rank = (tag: Tag) => (lit(tag) ? 0 : tag.pick?.kind === 'person' ? 1 : 2)
    shown.sort((a, b) => rank(a.tag) - rank(b.tag) || b.y - a.y)
    for (const { tag, x: middle, y } of shown) {
      let x = middle
      if (tag.pick?.kind === 'person') {
        const mood = this.statusOf(tag.pick.id)
        const note = tag.pick.id === 'player' ? '' : statusText[mood]
        if (tag.note.textContent !== note) tag.note.textContent = note
        if (tag.el.dataset.mood !== mood) tag.el.dataset.mood = mood
        tag.el.classList.toggle('terminal', this.terminals.has(tag.pick.id))
      }
      const [w, h] = [tag.el.offsetWidth, tag.el.offsetHeight]
      let top = y - h
      if (tag.el.classList.contains('picked')) {
        x = Math.min(this.rect.w - w / 2 - 10, Math.max(w / 2 + 10, x))
        const spot = this.placeOf(tag.pick!.id)
        if (top < 160 && spot) top = ((1 - new THREE.Vector3(spot.at[0], 0, spot.at[1] + spot.half * 1.9).project(this.camera).y) / 2) * this.rect.h + 8
        if (Math.abs(x - this.rect.w / 2) < 250 + w / 2) top = Math.min(top, this.rect.h - 200 - h)
      }
      if (names.tags.includes(tag)) {
        x = Math.min(this.rect.w - w / 2 - 10, Math.max(w / 2 + 10, x))
        top = Math.max(10, top)
        for (const { el, box } of panels) {
          if (x - w / 2 > box.right + 8 || x + w / 2 < box.left - 8 || top > box.bottom + 8 || top + h < box.top - 8) continue
          if (el.matches('.plate')) x = box.right + w / 2 + 12
          else if (el.matches('.files')) x = box.left - w / 2 - 12
          else top = box.top - h - 12
        }
      }
      const must = lit(tag) || tag.pick?.kind !== 'person' || tag.pick.id === 'player' || tag.el.dataset.mood === 'alert'
      const cover = !must && boxes.some((b) => x - w / 2 < b.r && x + w / 2 > b.l && top < b.b && top + h > b.t)
      tag.el.style.visibility = cover ? 'hidden' : ''
      if (cover) continue
      for (let i = 0; i < 6; i++) {
        const clash = boxes.find((b) => x - w / 2 < b.r && x + w / 2 > b.l && top < b.b && top + h > b.t)
        if (!clash) break
        top = clash.t - h - 2
      }
      boxes.push({ l: x - w / 2, r: x + w / 2, t: top, b: top + h })
      tag.el.style.transform = `translate(${Math.round(x - w / 2)}px,${Math.round(top)}px)`
    }
  }
}
