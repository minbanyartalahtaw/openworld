import type { FreeStreet } from '../../../shared/town'
import { type LayoutName, layouts } from '../world/layouts'
import { type Plan, cell, cols, grow, middle, now, rows } from '../world/plan'
import { pic } from './html'
import type { Shell } from './shell'

const dot = 6
const paving: Record<FreeStreet, string> = { sand: '#f0d59c', cobble: '#cfc9c0', brick: '#d98a68', plank: '#c08a52', slab: '#f6f1e6', dirt: '#b98a5a' }
const roofs = ['#f0503f', '#ffb21e', '#2f9df4', '#9b5cf0', '#ff7fb6', '#22b8c4']
const crowns: Record<string, [string, number]> = { oak: ['#4f9a35', 5], lime: ['#6db53f', 5], pine: ['#2f7a45', 5], bush: ['#5aa63c', 3], flower: ['#ffe27a', 2], rock: ['#b9b3a8', 2.5], stump: ['#9a6b40', 2.5] }

/** A small map of a layout, seen from above. */
const draw = (plan: Plan) => {
  const canvas = document.createElement('canvas')
  canvas.width = cols * dot
  canvas.height = rows * dot
  const pen = canvas.getContext('2d')!
  const at = (x: number, z: number) => [(x / cell + cols / 2) * dot, (z / cell + rows / 2) * dot]
  pen.fillStyle = '#8fce5a'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  for (const [k, street] of plan.roads) {
    pen.fillStyle = paving[street as FreeStreet]
    pen.fillRect((k % cols) * dot, Math.floor(k / cols) * dot, dot, dot)
  }
  for (const [k, name] of plan.decor) {
    if (!crowns[name]) continue
    const [color, size] = crowns[name]
    const [x, y] = at(...middle(k))
    pen.fillStyle = color
    pen.beginPath()
    pen.arc(x, y, size, 0, Math.PI * 2)
    pen.fill()
  }
  const roof = (x: number, z: number, size: number, color: string) => {
    const [a, b] = at(x, z)
    const half = (size * dot) / 2
    pen.beginPath()
    pen.roundRect(a - half, b - half, half * 2, half * 2, size)
    pen.fillStyle = color
    pen.fill()
    pen.strokeStyle = '#3a2114'
    pen.lineWidth = 1.5
    pen.stroke()
  }
  plan.homes.forEach(({ x, z }, i) => roof(x, z, 2, roofs[i % roofs.length]))
  for (const { x, z } of Object.values(plan.sites)) roof(x, z, 4, '#fff3d9')
  return canvas.toDataURL()
}

export const makeLayouts = ({ open, close }: Shell) => {
  const photos = new Map<LayoutName, string>()
  const names = Object.keys(layouts) as LayoutName[]
  let use: (plan: Plan, name: string) => void = () => {}

  const card = (id: LayoutName) => {
    const plan = layouts[id].make()
    const on = !now.plan.away.size && JSON.stringify(plan.homes) === JSON.stringify(now.plan.homes)
    if (!plan.own && !photos.has(id)) for (const ref of ['library', ...plan.homes.map((_, i) => `h${i}`)]) grow(plan, ref)
    if (!photos.has(id)) photos.set(id, draw(plan))
    const { name, about } = layouts[id]
    return `<li><button data-map="${id}"${on ? ' aria-current="true"' : ''}><img src="${photos.get(id)}" alt=""><b>${name}</b><span>${about}</span>${on ? '<i>In use</i>' : ''}</button></li>`
  }
  /** Shows the ready layouts. The one you click goes to `then`. */
  const show = (then: typeof use) => {
    use = then
    open('maps', 'Ready layouts', pic('layout'), `<p>Each one has room for 100 houses. Click one to use it, then change anything you like.</p><ul class="maps">${names.map(card).join('')}</ul>`)
  }
  const press = ({ map }: DOMStringMap) => {
    if (!map) return false
    const { name, make } = layouts[map as LayoutName]
    close()
    use(make(), name)
    return true
  }
  return { show, press }
}
export type Layouts = ReturnType<typeof makeLayouts>
