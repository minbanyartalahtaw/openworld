import { type Decor, type Street, freeDecor, freeStreets } from '../../../shared/town'
import { channels, ownerAt, save as store } from '../state/town'
import { leftOf, leftText, mayPave, mayPlace, onlyMine } from '../state/purse'
import type { Brush, Tool } from '../world/design'
import type { Game } from '../world/game'
import { decors, isStreet, now, read, streets, write } from '../world/plan'
import { pic } from './html'
import { pavingOf } from './icons'
import type { Layouts } from './layouts'

const tools: [Tool, string, string][] = [['move', 'house', 'Move'], ['street', 'road', 'Streets'], ['decor', 'tree', 'Decorate'], ['erase', 'broom', 'Erase']]
const widths: [Brush, string][] = [['thin', 'Narrow'], ['wide', 'Wide'], ['area', 'Fill area']]
type Shelf = 'free' | 'shop'
const shelves: [Shelf, string][] = [['free', 'Free'], ['shop', 'From the Shop']]
const shelfOf = (item: Decor): Shelf => (freeDecor.some((one) => one === item) ? 'free' : 'shop')
const onShelf = (shelf: Shelf) => (Object.keys(decors) as Decor[]).filter((item) => shelfOf(item) === shelf && mayPlace(item))
const help: Record<Tool, string> = {
  move: 'Drag a building or a group to a new place. Click one to turn it. Drag the grass to move the map.',
  street: 'Drag on the grass to draw a street. Hold right click to move the map.',
  decor: 'Click the grass to place it. Hold right click to move the map.',
  erase: 'Drag over streets or decorations to remove them. Buildings go to the tray. Hold right click to move the map.'
}
const placing = 'Click a thing in the tray, then click the grass. Or drag it from the tray. Press R to turn it. Hold right click to move the map.'
const part = (title: string, body: string, side = '') => `<section class="part"><header><h3>${title}</h3>${side}</header>${body}</section>`
const plain = (text: string, act: string, off = false, tone = 'plain') => `<button class="btn ${tone}" data-act="${act}" ${off ? 'disabled' : ''}><span>${text}</span></button>`

export const startPlanner = (game: Game, hud: HTMLElement, maps: Layouts, onChange: () => void, onPlace: (ref: string, add: boolean) => void, card: (ref: string) => { icon: string; name: string }) => {
  const { design } = game
  const box = document.createElement('div')
  box.className = 'planner'
  box.hidden = true
  hud.append(box)
  let saved = true
  let word = ''
  let asking = false
  let shelf: Shelf = 'free'

  const lotOf = (ref: string | null) => (ref && /^h\d+$/.test(ref) ? Number(ref.slice(1)) : -1)
  const things = (n: number) => `${n} ${n === 1 ? 'thing is' : 'things are'} still in the tray`
  const streetParts = () => {
    const kinds = (Object.keys(streets) as Street[]).filter(mayPave).map((id) => `<button class="pickme" data-street="${id}" aria-pressed="${design.street === id}"><img src="${pavingOf(id)}" alt=""><span>${streets[id]}</span></button>`).join('')
    const sizes = widths.map(([id, text]) => `<button class="pickme" data-brush="${id}" aria-pressed="${design.brush === id}"><i class="lawn ${id}"><i style="background-image:url(${pavingOf(design.street)})"></i></i><span>${text}</span></button>`).join('')
    return part('Street', `<div class="chips decors">${kinds}</div>`, plain('Use on all streets', 'repave')) + part('Size', `<div class="chips" role="group" aria-label="Size">${sizes}</div>`)
  }
  const eraseParts = () => part('Size', '', `<div class="seg" role="group" aria-label="Size">${widths.filter(([id]) => id !== 'area').map(([id, text]) => `<button data-brush="${id}" aria-pressed="${design.brush === id}">${text}</button>`).join('')}</div>`)
  const decorParts = () => {
    const items = onShelf(shelf).map((id) => {
      const text = shelf === 'shop' ? leftText(id, now.plan.decor) : ''
      const left = text && leftOf(id, now.plan.decor)
      return `<button class="pickme model" data-decor="${id}" aria-pressed="${design.decor === id}" ${text ? `title="${text}" aria-label="${decors[id]}, ${text}"` : ''}>${pic(id)}<span>${decors[id]}</span>${text ? `<i class="have ${left ? '' : 'zero'}">${left}</i>` : ''}</button>`
    }).join('')
    const tabs = `<div class="seg" role="group" aria-label="Show">${shelves.map(([id, text]) => `<button data-shelf="${id}" aria-pressed="${shelf === id}">${text} (${onShelf(id).length})</button>`).join('')}</div>`
    return part('Decoration', items ? `<div class="chips decors">${items}</div>` : '<p>Nothing here yet. Decorations you buy in the Shop show up here.</p>', tabs)
  }
  const options = () => {
    const stock = design.tray
    if (asking && stock.length) return `<p>${things(stock.length)}. Everything needs a place before you finish.</p>${plain('Place all for me', 'seat', false, 'go')}${plain('Keep editing', 'keep')}`
    const lot = lotOf(design.picked)
    const extra = !design.picked ? '' : lot >= 0 && !ownerAt(lot) ? plain('Create New Agent here', 'build', false, 'go') : lot >= 0 || channels.some((c) => c.id === design.picked) ? plain(lot >= 0 ? 'Delete agent' : 'Delete group', 'remove', false, 'stop') : ''
    const away = design.picked ? plain(lot >= 0 && !ownerAt(lot) ? 'Remove this place' : 'Put in tray', 'store', false, 'main') : ''
    if (design.tool === 'move' && stock.length) return `<div class="chips stock">${stock.map((ref) => {
      const { icon, name } = card(ref)
      return `<button class="pickme model" data-stock="${ref}" aria-pressed="${design.held === ref}">${icon}<span>${name}</span></button>`
    }).join('')}</div>${plain('Turn', 'turn', !design.picked && !design.held, 'info')}${away}${extra}${design.picked ? '' : plain('Place all for me', 'seat')}`
    if (design.tool === 'move') return design.picked ? `${plain('Turn', 'turn', false, 'info')}${away}${extra}` : ''
    if (design.tool === 'erase') return eraseParts()
    return design.tool === 'street' ? streetParts() : decorParts()
  }

  const draw = () => {
    if (box.hidden) return
    const active = document.activeElement instanceof HTMLElement && box.contains(document.activeElement) ? { ...document.activeElement.dataset } : null
    const stock = design.tray.length
    const strip = box.querySelector('.stock, .decors')?.scrollLeft ?? 0
    const { roads, decor } = now.plan
    const cut = game.places.filter((p) => !p.joined).length
    const state = word || design.note || (stock ? `${stock} left to place` : cut ? `${cut} ${cut === 1 ? 'place has' : 'places have'} no street at the door` : saved ? 'Every place has a street. Map saved.' : 'Saving does not work right now. Use Save to file.')
    box.innerHTML = `<div class="plate"><h2>Layout mode</h2><p>${design.tool === 'move' && stock ? placing : help[design.tool]}${design.tool === 'move' && !stock && now.plan.homes.some((_, i) => !ownerAt(i) && !now.plan.away.has(`h${i}`)) ? ' Light squares are free places for new agents.' : ''}</p><p class="state ${design.note || (!word && !stock && (cut || !saved)) ? 'warn' : ''}" role="status">${state}</p></div>
      <div class="files">${plain('Ready layouts', 'ready', false, 'main')}${plain('Save to file', 'save')}${plain('Open a file', 'load')}${plain('Clear all', 'wipe', !roads.size && !decor.size && !game.places.length, 'stop')}</div>
      <div class="tray"><div class="options">${options()}</div><div class="line"><div class="kit">${tools.map(([id, icon, text]) => `<button class="tile" data-tool="${id}" aria-pressed="${design.tool === id}">${pic(icon)}<span>${text}</span>${id === 'move' && stock ? `<i class="left">${stock}</i>` : ''}</button>`).join('')}</div><div class="ends">${plain('Undo', 'undo', !design.canUndo)}${plain('Redo', 'redo', !design.canRedo)}${plain('Done', 'done', false, 'go')}</div></div></div>`
    if (active) for (const [name, value] of Object.entries(active)) box.querySelector<HTMLElement>(`[data-${name}="${value}"]`)?.focus()
    const line = box.querySelector('.stock, .decors')
    if (!line) return
    line.scrollLeft = strip
    line.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  const load = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,application/json'
    input.onchange = async () => {
      const file = input.files?.[0]
      const got = file && read(await file.text())
      if (!file) return
      const all = got?.decor.size ?? 0
      if (got) got.decor = onlyMine(got.decor)
      const left = all - (got?.decor.size ?? 0)
      const bare = got ? [...got.roads].filter(([, name]) => !mayPave(name)) : []
      for (const [at] of bare) got!.roads.set(at, freeStreets[0])
      word = got ? `Map opened. Your agents and groups stay. ${left ? `${left === 1 ? 'One decoration was' : `${left} decorations were`} left out, because you have no more of them or the town is full. ` : ''}${bare.length ? `Streets you did not buy yet are ${streets[freeStreets[0]]} now. ` : ''}Undo brings the old map back.` : 'That file does not open here. Use a map saved from this town.'
      if (got) design.swap(got)
      else draw()
      word = ''
    }
    input.click()
  }
  const save = () => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([write(now.plan)], { type: 'application/json' }))
    link.download = 'my-town-map.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 2000)
  }

  const toggle = (on: boolean, item?: Decor | Street) => {
    if (on === game.designing) return true
    if (!on && design.tray.length) {
      asking = true
      design.use('move')
      return false
    }
    box.hidden = !on
    game.setDesign(on)
    if (item && isStreet(item)) {
      design.street = item
      design.use('street')
    } else if (item) {
      design.decor = item
      shelf = shelfOf(item)
      design.use('decor')
    }
    draw()
    onChange()
    return true
  }
  const say = (text: string, then: () => void) => {
    word = text
    then()
    word = ''
  }
  const acts: Record<string, () => void> = {
    turn: () => design.turn(), repave: () => design.repave(), undo: () => design.undo(), redo: () => design.redo(),
    wipe: () => say('The map is clean. Your agents and chats are safe in the tray. Undo brings the map back.', () => design.wipe()),
    ready: () => maps.show((plan, name) => {
      say(`${name} is on the map. Change anything you like. Undo brings your old map back.`, () => design.swap(plan))
      game.whole()
    }),
    seat: () => {
      const left = design.seat()
      say(left ? `No room for ${left} more. Erase some streets, then try again.` : 'Everything has a place. Press Done when you like it.', draw)
    },
    store: () => design.store(),
    keep: draw,
    done: () => { toggle(false) }, save, load,
    remove: () => design.picked && onPlace(design.picked, false),
    build: () => design.picked && onPlace(design.picked, true)
  }

  box.addEventListener('click', (e) => {
    const hit = (e.target as HTMLElement).closest('button')
    if (!hit) return
    e.stopPropagation()
    const { tool, brush, street, decor, act, stock, shelf: next } = hit.dataset
    asking = false
    if (stock) return stock === design.held ? design.use('move') : design.hold(stock)
    if (tool === 'decor') shelf = shelfOf(design.decor)
    if (tool) design.use(tool as Tool)
    if (next) {
      shelf = next as Shelf
      const items = onShelf(shelf)
      if (items.length && !items.includes(design.decor)) design.decor = items[0]
    }
    if (brush) design.brush = brush as Brush
    if (street) design.street = street as Street
    if (decor) design.decor = decor as Decor
    if (act) return acts[act]()
    draw()
  })
  box.addEventListener('pointerdown', (e) => {
    design.grab = (e.button === 0 && (e.target as HTMLElement).closest<HTMLElement>('[data-stock]')?.dataset.stock) || null
  })
  addEventListener('pointerup', () => { design.grab = null })
  addEventListener('pointercancel', () => { design.grab = null })
  box.addEventListener('wheel', (e) => {
    const line = (e.target as HTMLElement).closest('.stock, .decors')
    if (line) line.scrollLeft += e.deltaX || e.deltaY
  }, { passive: true })
  design.onState = () => {
    saved = store()
    draw()
  }
  return toggle
}
