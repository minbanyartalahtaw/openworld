import * as THREE from 'three'
import { type Channel, type Decor, type Kind, type Spot, type Street, besideNames } from '../../../shared/town'
import { channels, mine, ownerAt, residents } from '../state/town'
import { type Item, Many, shape } from './many'
import { type Rect, cell, cols, doorway, exits, inside, key, middle, now, place, rows, taken } from './plan'
import { type Look, style } from './style'
import { agents } from './style/looks'
import { Sculpt, type V2, type V3, dye, isMesh, random } from './style/shapes'
import { type Pool, airy } from './time'
import { Walk } from './walk'

const { palette: c } = style

export interface Place { id: string; name: string; about: string; at: V2; turn: number; half: number; top: number; door: V2; stands: V2[]; joined: boolean; number: number; owner?: Look; channel?: Channel }

const q = Math.PI / 2
const [edge, south] = [(cols * cell) / 2, (rows * cell) / 2]
const north = -south
export const doorX: Record<Kind, number> = { player: 0, coordinator: -0.35, frontend: -0.35, build: -0.35, logo: -0.1, research: -0.45 }
const tops: Record<Kind, number> = { player: 4, coordinator: 4.4, frontend: 3.9, build: 3.9, logo: 5.4, research: 3.9 }
export interface Town { places: Place[]; free: number; edge: number; north: number; south: number }

export const ghost = (ref: string) => {
  const s = new Sculpt()
  const owner = ref.startsWith('h') ? ownerAt(Number(ref.slice(1))) : null
  const channel = channels.find((c) => c.id === ref)
  if (owner) style.house(s, owner)
  else if (channel) style.forum(s, channel.color)
  else if (ref === 'mine') style.mansion(s, mine.color)
  else if (ref === 'library') style.library(s)
  else s.add('leaf', '#dff5a0', new THREE.BoxGeometry(3.7, 0.08, 3.7).toNonIndexed())
  return s.done(style.stuff, 2.2, false)
}

export const headcount = ({ members }: Channel) => `${members.length} ${members.length === 1 ? 'member' : 'members'}`
const ringOf = (r: number, n: number) => Array.from({ length: n }, (_, i): V2 => {
  const angle = 0.6 + (n > 1 ? i / (n - 1) : 0.5) * (Math.PI * 2 - 1.2)
  return [Math.sin(angle) * r, Math.cos(angle) * r]
})

export const laneOf = (ref: string) => (ref in now.plan.sites || ref.startsWith('c-') ? 0 : doorX[ownerAt(Number(ref.slice(1)))?.kind ?? 'player'])

const paint = (size: number, fill: string, draw: (g: CanvasRenderingContext2D, dice: () => number) => void) => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  g.fillStyle = fill
  g.fillRect(0, 0, size, size)
  draw(g, random(21))
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 8
  return map
}

const daub = (g: CanvasRenderingContext2D, dice: () => number, size: number, count: number, tones: string[], small: number, big: number) => {
  for (let i = 0; i < count; i++) {
    g.fillStyle = tones[Math.floor(dice() * tones.length)]
    const [x, y, r] = [dice() * size, dice() * size, small + dice() * (big - small)]
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      g.beginPath()
      g.ellipse(x + dx, y + dy, r, r * 0.55, -0.78, 0, 7)
      g.fill()
    }
  }
}

const matte = (map: THREE.Texture) => {
  const material = new THREE.MeshStandardMaterial({ map, roughness: 1 })
  material.onBeforeCompile = (shader) => airy(shader)
  return material
}
const looks = (() => {
  let made: Record<'grass' | 'forest' | 'plaza', THREE.MeshStandardMaterial> | null = null
  return () => (made ??= {
    grass: matte(paint(1024, c.grass, (g, dice) => {
      for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) {
        if ((x + y) % 2) continue
        g.fillStyle = 'rgba(120,180,40,.24)'
        g.beginPath()
        g.roundRect(x * 128 + 1, y * 128 + 1, 126, 126, 16)
        g.fill()
      }
      daub(g, dice, 1024, 90, ['rgba(200,236,90,.35)', 'rgba(110,175,45,.28)'], 8, 40)
    })),
    forest: matte(paint(1024, c.forest, (g, dice) => daub(g, dice, 1024, 150, ['rgba(120,190,60,.35)', 'rgba(40,130,60,.3)', 'rgba(150,210,70,.22)'], 14, 70))),
    plaza: matte(paint(1024, '#c9a676', (g) => {
      const k = 512 / 2.9
      for (const [r1, r2, n, tones] of [[2.25, 2.84, 26, ['#efe9dd', '#e2d9cc']], [1.5, 2.18, 18, ['#f7dfa9', '#efd092']], [0.75, 1.43, 12, ['#efe9dd', '#dfd6cb']]] as [number, number, number, string[]][]) for (let i = 0; i < n; i++) {
        const [a, b] = [(i / n) * 6.2832 + 0.02, ((i + 1) / n) * 6.2832 - 0.02]
        g.fillStyle = tones[i % 2]
        g.beginPath()
        g.arc(512, 512, r2 * k, a, b)
        g.arc(512, 512, r1 * k, b - 0.02, a + 0.02, true)
        g.fill()
      }
    }))
  })
})()

const slabs = (g: CanvasRenderingContext2D, dice: () => number, across: number, down: number, gap: number, round: number, tones: string[], shift = true) => {
  const [w, h] = [1024 / across, 1024 / down]
  for (let y = 0; y < down; y++) {
    const line = Array.from({ length: across }, () => tones[Math.floor(dice() * tones.length)])
    for (let x = -1; x < across; x++) {
      const [px, py] = [x * w + (shift ? (y % 2) * (w / 2) : 0) + gap, y * h + gap]
      g.fillStyle = line[(x + across) % across]
      g.beginPath()
      g.roundRect(px, py, w - gap * 2, h - gap * 2, round)
      g.fill()
      g.fillStyle = 'rgba(255,255,255,.2)'
      g.beginPath()
      g.roundRect(px + gap, py + gap * 0.6, w - gap * 4, h * 0.16, round)
      g.fill()
    }
  }
}

const pavers: Record<Street, { base: string; tile: number; curb: boolean; draw: (g: CanvasRenderingContext2D, dice: () => number) => void }> = {
  sand: { base: '#d9b277', tile: 4, curb: true, draw: (g, dice) => slabs(g, dice, 6, 10, 5, 20, ['#f3d59b', '#f0cf92', '#f6dba8', '#eecb8d']) },
  cobble: { base: '#8f8c98', tile: 4, curb: true, draw: (g, dice) => slabs(g, dice, 8, 8, 6, 52, ['#cdc9c6', '#bfbcc0', '#d8d4cf', '#b5b3bb']) },
  brick: { base: '#a65238', tile: 4, curb: true, draw: (g, dice) => slabs(g, dice, 6, 12, 5, 9, ['#e0805a', '#d9744f', '#e88d66', '#cf6a49']) },
  plank: { base: '#7a4526', tile: 4, curb: false, draw: (g, dice) => slabs(g, dice, 2, 8, 4, 10, ['#cf8a4a', '#c57e40', '#d99758', '#bd7739']) },
  slab: { base: '#b9b4bd', tile: 4, curb: true, draw: (g, dice) => slabs(g, dice, 4, 4, 6, 16, ['#f4efe6', '#ebe5dc', '#fbf7ef', '#e6e0db'], false) },
  dirt: { base: '#c08d55', tile: 8, curb: false, draw: (g, dice) => {
    daub(g, dice, 1024, 170, ['rgba(222,176,118,.5)', 'rgba(150,100,55,.3)', 'rgba(205,154,96,.5)'], 14, 60)
    daub(g, dice, 1024, 60, ['#d9bb91', '#a77a4c', '#e4cda9'], 5, 11)
  } }
}
const paved = new Map<Street, THREE.MeshStandardMaterial>()
const pave = (street: Street) => {
  if (!paved.has(street)) paved.set(street, matte(paint(1024, pavers[street].base, pavers[street].draw)))
  return paved.get(street)!
}
export const swatch = (street: Street) => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 120
  canvas.getContext('2d')!.drawImage(pave(street).map!.image as HTMLCanvasElement, 0, 0, 512, 512, 0, 0, 120, 120)
  return canvas.toDataURL()
}

const flat = ([x0, z0, x1, z1]: Rect, y: number, tile: number, material: THREE.Material) => {
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-q).translate((x0 + x1) / 2, y, (z0 + z1) / 2)
  const [pos, uv] = [geo.getAttribute('position'), geo.getAttribute('uv')]
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / tile, -pos.getZ(i) / tile)
  const mesh = new THREE.Mesh(geo, material)
  mesh.receiveShadow = true
  return mesh
}

const floorOf = (rects: Rect[], y: number, tile: number, material: THREE.Material) => {
  const [pos, uv, nor, index] = [[], [], [], []] as number[][]
  rects.forEach(([x0, z0, x1, z1], n) => {
    for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]) {
      pos.push(x, y, z)
      nor.push(0, 1, 0)
      uv.push(x / tile, -z / tile)
    }
    index.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3)
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  const mesh = new THREE.Mesh(geo, material)
  mesh.receiveShadow = true
  return mesh
}

export class Village {
  root = new THREE.Group()
  walk: Walk
  town: Town
  pools: Pool[] = []
  lamps: V3[] = []
  stacks: V3[] = []
  private many: Many[] = []

  constructor() {
    const { plan } = now
    const { root } = this
    const paper = looks()
    const busy = taken(plan)
    const far = 420
    root.add(flat([-far, -far, far, far], -0.06, 14, paper.forest), flat([-edge, north, edge, south], 0, 8, paper.grass))

    const paths: { rect: Rect; street: Street }[] = []
    const settle = (ref: string, spot: Spot, lane: number, front: number, wide: number, half: number, stands: V2[]) => {
      const path = doorway(plan, ref, spot, lane, wide, half - 0.25, busy)
      if (path) paths.push(path)
      return { at: [spot.x, spot.z] as V2, turn: spot.turn, half, door: place(spot, [lane, front]), stands: stands.map((s) => place(spot, s)), joined: Boolean(path) }
    }
    const places: Place[] = [
      { id: 'mine', name: 'My house', about: 'Study, skills, tasks and settings', top: 5.4, number: 0, ...settle('mine', plan.sites.mine, 0, 2.95, 0.7, 2.15, [-1.7, 1.7, -3.3, 3.3].map((x) => [x, 3.25])) },
      { id: 'library', name: 'Library', about: 'Files your agents made', top: 4.6, number: 0, ...settle('library', plan.sites.library, 0, 2.95, 0.7, 2.15, [-1.7, 1.7, -3.3, 3.3].map((x) => [x, 3.25])) },
      ...residents.filter((r) => !plan.away.has(`h${r.slot}`)).map((owner): Place => {
        const lane = doorX[owner.kind]
        return { id: `home-${owner.id}`, name: `${owner.name}'s house`, about: `House ${owner.slot + 1}. ${owner.trait}`, top: tops[owner.kind], number: owner.slot + 1, owner, ...settle(`h${owner.slot}`, plan.homes[owner.slot], lane, 2.25, 0.52, 1.45, [[lane - 1.45, 2.15], [lane - 2.55, 2.5]]) }
      }),
      ...channels.filter((c) => plan.spots.has(c.id)).map((channel): Place => ({ id: channel.id, name: channel.name, about: headcount(channel), top: 3.2, number: 0, channel, ...settle(channel.id, plan.spots.get(channel.id)!, 0, 3.9, 0.8, 3.7, ringOf(2.5, channel.members.length)) }))
    ].filter((p) => !plan.away.has(p.id))
    const meets = places.filter((p) => p.channel)
    this.town = { places, free: plan.homes.length - residents.length, edge, north, south }

    const walk = (this.walk = new Walk(-edge, north, edge, south, 2))
    const block = (x: number, z: number, r: number) => walk.disc(x, z, r + 0.35)
    const tiles = new Map<Street, Rect[]>()
    const tile = (street: Street, rect: Rect) => {
      if (!tiles.has(street)) tiles.set(street, [])
      tiles.get(street)!.push(rect)
    }
    const curbs: Item[] = []
    const kerb = (x: number, z: number, turn: number) => {
      if (paths.some(({ rect: r }) => x > r[0] - 0.45 && x < r[2] + 0.45 && z > r[1] - 0.45 && z < r[3] + 0.45)) return
      curbs.push({ x, z, turn })
    }
    const gates: { x: number; z: number; turn: number }[] = []
    for (const [k, street] of plan.roads) {
      const [i, j] = [k % cols, Math.floor(k / cols)]
      const [x, z] = middle(k)
      tile(street, [x - 1, z - 1, x + 1, z + 1])
      walk.box(x, z, 1, 1, 1)
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!inside(i + di, j + dj)) continue
        const next = key(i + di, j + dj)
        if (plan.roads.has(next) || !pavers[street].curb) continue
        for (const t of [-0.5, 0.5]) kerb(x + (di ? di : t), z + (dj ? dj : t), di ? q : 0)
      }
    }
    const ways = exits(plan.roads)
    for (const { i, j, di, dj } of ways) {
      const [x, z] = middle(key(i, j))
      tile(plan.roads.get(key(i, j))!, di ? [Math.min(x + di, x + di * 260), z - 1, Math.max(x + di, x + di * 260), z + 1] : [x - 1, Math.min(z + dj, z + dj * 260), x + 1, Math.max(z + dj, z + dj * 260)])
      gates.push({ x: x + di, z: z + dj, turn: di ? q : 0 })
    }
    for (const [street, rects] of tiles) root.add(floorOf(rects, 0.02, pavers[street].tile, pave(street)))
    for (const street of new Set(paths.map((p) => p.street))) root.add(floorOf(paths.filter((p) => p.street === street).map((p) => p.rect), 0.035, pavers[street].tile, pave(street)))
    for (const { rect: [x0, z0, x1, z1], street } of paths) {
      walk.box((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 1)
      if (!pavers[street].curb) continue
      const long = x1 - x0 > z1 - z0
      const size = (long ? x1 - x0 : z1 - z0) - 0.35
      const n = Math.max(1, Math.round(size))
      for (let t = 0; t < n; t++) {
        const [a, b] = [((t + 0.5) / n) * size, size / n]
        for (const side of [0, 1]) curbs.push(long ? { x: x0 + a + 0.1, z: side ? z1 : z0, turn: 0, long: b } : { x: side ? x1 : x0, z: z0 + a + 0.1, turn: q, long: b })
      }
    }
    const round = (r: number, y: number, { x, z }: Spot, material: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 56).rotateX(-q).translate(x, y, z), material)
      mesh.receiveShadow = true
      root.add(mesh)
    }
    const [flags, leads]: Item[][] = [[], []]
    for (const { at, turn, channel } of meets) {
      const spot: Spot = { x: at[0], z: at[1], turn }
      round(3.75, 0.04, spot, paper.plaza)
      walk.disc(spot.x, spot.z, 3.75, 1)
      ringOf(3.45, channel!.members.length).forEach((p, i) => {
        const [x, z] = place(spot, p)
        const look = residents.find((r) => r.id === channel!.members[i])
        flags.push({ x, z, ...(look && { color: look.color }), turn: q / 2 })
        if (look?.id === channel!.lead) leads.push({ x, z, turn: q / 2 })
      })
    }

    const piles = Object.fromEntries(Object.keys(style.decor).map((name) => [name, [] as Item[]])) as Record<Decor, Item[]>
    for (const [k, name] of plan.decor) {
      const dice = random(k + 7)
      const [cx, cz] = middle(k)
      const { solid, size, still } = style.decor[name]
      const loose = still ? 0 : 0.35
      const [x, z] = [cx + (dice() - 0.5) * loose, cz + (dice() - 0.5) * loose]
      if (plan.roads.has(k) || busy.has(k) || paths.some(({ rect: r }) => x > r[0] - 0.9 && x < r[2] + 0.9 && z > r[1] - 0.9 && z < r[3] + 0.9)) continue
      piles[name].push({ x, z, size: size * (0.94 + dice() * 0.12), turn: still ? 0 : dice() * 6.3 })
      if (solid) block(x, z, solid)
    }
    for (const { x, z, size = 1 } of piles.lamp) {
      this.lamps.push([x, 1.68 * size, z])
      this.pools.push({ x, z, r: 6.2, power: 0.92 })
    }
    for (const { at: [x, z], half, channel, turn, owner, id } of places) {
      const [fx, fz] = place({ x, z, turn }, [0, half + 0.5])
      this.pools.push({ x, z, r: channel ? 6.6 : half * 2.7, power: channel ? 0.72 : 0.6 }, ...(channel ? [] : [{ x: fx, z: fz, r: half * 1.9, power: 0.55 }]))
      const [cx, cz, y] = id === 'mine' ? [0.95, -0.7, 3.95] : [0.55, -0.45, 3.4]
      if (id !== 'mine' && owner?.kind !== 'build') continue
      const [sx, sz] = place({ x, z, turn }, [cx, cz])
      this.stacks.push([sx, y, sz])
    }
    const boxes: Item[] = []
    plan.homes.forEach((spot, i) => {
      const owner = ownerAt(i)
      if (!owner || plan.away.has(`h${i}`)) return
      const [x, z] = place(spot, [doorX[owner.kind] + 0.95, 2.05])
      boxes.push({ x, z, color: owner.color, turn: spot.turn * q })
      block(x, z, 0.05)
    })

    const dice = random(77)
    const ring = 14
    const near = new Map<string, V2[]>()
    const wild: Record<string, Item[]> = {}
    for (let i = 0, made = 0; i < 8000 && made < 760; i++) {
      const [x, z] = [(dice() - 0.5) * 2 * (edge + ring), (dice() - 0.5) * 2 * (south + ring)]
      if ((Math.abs(x) < edge + 1.6 && Math.abs(z) < south + 1.6) || gates.some((g) => (g.turn ? Math.abs(z - g.z) < 2.2 && x * g.x > 0 && Math.abs(x) > edge : Math.abs(x - g.x) < 2.2 && z * g.z > 0 && Math.abs(z) > south))) continue
      const [cx, cz] = [Math.floor(x / 2.4), Math.floor(z / 2.4)]
      if ([-1, 0, 1].some((a) => [-1, 0, 1].some((b) => near.get(`${cx + a},${cz + b}`)?.some(([m, n]) => Math.hypot(m - x, n - z) < 2.4)))) continue
      near.set(`${cx},${cz}`, [...(near.get(`${cx},${cz}`) ?? []), [x, z]])
      const kind = dice()
      const name: Decor = kind < 0.32 ? 'oak' : kind < 0.54 ? 'lime' : kind < 0.88 ? 'pine' : kind < 0.94 ? 'bush' : 'rock'
      ;(wild[name] ??= []).push({ x, z, size: name === 'pine' ? 1.1 + dice() * 0.5 : 0.95 + dice() * 0.3, turn: dice() * 6.3 })
      made++
    }

    const walls: Item[] = []
    const posts: Item[] = [-edge, edge].flatMap((x) => [north, south].map((z) => ({ x, z })))
    const side = (count: number, at: (n: number) => V2, spot: (t: number) => V2, turn: number) => {
      const open = (i: number, j: number) => ways.some((w) => w.i === i && w.j === j && Boolean(w.di) === Boolean(turn))
      for (let n = 0; n < count; n++) {
        const gate = open(...at(n))
        const [x, z] = spot(n + 0.5)
        if (!gate) walls.push({ x, z, turn })
        if (n && gate !== open(...at(n - 1))) {
          const [px, pz] = spot(n + (gate ? -0.18 : 0.18))
          posts.push({ x: px, z: pz })
        }
      }
    }
    for (const [j, z] of [[0, north], [rows - 1, south]]) side(cols, (n) => [n, j], (t) => [t * cell - edge, z], 0)
    for (const [i, x] of [[0, -edge], [cols - 1, edge]]) side(rows, (n) => [i, n], (t) => [x, t * cell + north], q)

    for (const { at, turn } of meets) {
      const spot: Spot = { x: at[0], z: at[1], turn }
      block(...at, 0.75)
      for (const k of [-1, 1]) block(...place(spot, [k * 1.3, 3.35]), 0.15)
    }
    for (const { x, z } of flags) block(x, z, 0.05)
    for (const p of places) if (!p.channel) walk.box(p.at[0], p.at[1], p.half + 0.35, p.half + 0.35)
    for (const x of [-edge, edge]) walk.box(x, 0, 0.9, south)
    for (const z of [north, south]) walk.box(0, z, edge, 0.9)

    const add = (name: string, draw: (s: Sculpt) => void, items: Item[], fade: number, far: number, shadow = true) => {
      if (items.length) this.many.push(new Many(name, shape(draw, fade), items, far, { shadow }))
    }
    for (const base of agents) {
      for (const beside of besideNames) {
        const items = places.filter((p) => p.owner?.kind === base.kind && style.besideOf(p.owner) === beside).map((p): Item => ({ x: p.at[0], z: p.at[1], turn: p.turn * q, color: p.owner!.color }))
        if (items.length) this.many.push(new Many(`home-${base.kind}-${beside}`, () => dye((s, color) => style.house(s, { ...base, color, beside }), 2.2), items, 3.6, { tint: true }))
      }
    }
    if (meets.length) this.many.push(new Many('forum', () => dye(style.forum, 2), meets.map((p) => ({ x: p.at[0], z: p.at[1], turn: p.turn * q, color: p.channel!.color })), 5, { tint: true }))
    if (flags.length) this.many.push(new Many('banner', () => dye(style.banner, 0.8), flags, 1.6, { tint: true }))
    add('crown', style.crown, leads, 0, 2)
    if (boxes.length) this.many.push(new Many('mailbox', () => dye(style.mailbox, 0.5), boxes, 1, { tint: true }))
    if (!plan.away.has('mine')) add(`mine-${mine.color}`, (s) => style.mansion(s, mine.color), [{ ...plan.sites.mine, turn: plan.sites.mine.turn * q }], 2.2, 4.5)
    if (!plan.away.has('library')) add('library', style.library, [{ ...plan.sites.library, turn: plan.sites.library.turn * q }], 2.2, 4.5)
    add('curb', style.curb, curbs, 0, 0.7, false)
    add('wall', (s) => style.wall(s, 2), walls, 0.9, 1.4)
    add('post', style.post, posts, 0.9, 1.4)
    for (const [name, { draw, fade, reach }] of Object.entries(style.decor)) add(name, draw, [...piles[name as Decor], ...(wild[name] ?? [])], fade, reach, name !== 'flower')
    for (const m of this.many) root.add(m.root)
  }

  show(view: THREE.Frustum | null, low: boolean) {
    for (const m of this.many) m.show(view, low)
  }

  end() {
    for (const m of this.many) m.end()
    this.root.traverse((o) => { if (isMesh(o) && !(o instanceof THREE.InstancedMesh)) o.geometry.dispose() })
    this.root.removeFromParent()
  }
}
