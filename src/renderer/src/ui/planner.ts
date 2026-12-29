import type { Decor, Street } from '../../../shared/town'
import { channels, ownerAt, save as store } from '../state/town'
import { mayPlace } from '../state/purse'
import type { Brush, Tool } from '../world/design'
import type { Game } from '../world/game'
import { decors, now, read, streets, write } from '../world/plan'
import { swatch } from '../world/village'
import { pic } from './html'

const tools: [Tool, string, string][] = [['move', 'house', 'Move'], ['street', 'road', 'Streets'], ['decor', 'tree', 'Decorate'], ['erase', 'broom', 'Erase']]
const widths: [Brush, string][] = [['thin', 'Narrow'], ['wide', 'Wide'], ['area', 'Area']]
const help: Record<Tool, string> = {
  move: 'Drag a building or a channel to a new place. Click one to turn it. Drag the grass to move the map.',
  street: 'Pick a material and drag to draw a street. Hold right click to move the map.',
  decor: 'Pick something and click the grass. Hold right click to move the map.',
  erase: 'Drag over streets or decorations to remove them. Buildings go to the tray. Hold right click to move the map.'
}
const placing = 'Click a thing in the tray, then click the grass. Or drag it from the tray. Press R to turn it. Hold right click to move the map.'
const plain = (text: string, act: string, off = false, tone = 'plain') => `<button class="btn ${tone}" data-act="${act}" ${off ? 'disabled' : ''}><span>${text}</span></button>`

export const startPlanner = (game: Game, hud: HTMLElement, onChange: () => void, onPlace: (ref: string, add: boolean) => void, card: (ref: string) => { icon: string; name: string }) => {
  const { design } = game
  const swatches: Partial<Record<Street, string>> = {}
  const box = document.createElement('div')
  box.className = 'planner'
  box.hidden = true
  hud.append(box)
  let saved = true
  let word = ''
  let asking = false

  const lotOf = (ref: string | null) => (ref && /^h\d+$/.test(ref) ? Number(ref.slice(1)) : -1)
  const things = (n: number) => `${n} ${n === 1 ? 'thing is' : 'things are'} still in the tray`
  const options = () => {
    const stock = design.tray
    if (asking && stock.length) return `<p>${things(stock.length)}. Everything needs a place before you finish.</p>${plain('Place all for me', 'seat', false, 'go')}${plain('Keep editing', 'keep')}`
    const lot = lotOf(design.picked)
    const extra = !design.picked ? '' : lot >= 0 && !ownerAt(lot) ? plain('Create New Agent here', 'build', false, 'go') : lot >= 0 || channels.some((c) => c.id === design.picked) ? plain(lot >= 0 ? 'Delete agent' : 'Delete channel', 'remove', false, 'stop') : ''
    const away = design.picked ? plain(lot >= 0 && !ownerAt(lot) ? 'Remove this place' : 'Put in tray', 'store', false, 'main') : ''
    if (design.tool === 'move' && stock.length) return `<div class="chips stock">${stock.map((ref) => {
      const { icon, name } = card(ref)
      return `<button class="pickme model" data-stock="${ref}" aria-pressed="${design.held === ref}">${icon}<span>${name}</span></button>`
    }).join('')}</div>${plain('Turn', 'turn', !design.picked && !design.held, 'info')}${away}${extra}${design.picked ? '' : plain('Place all for me', 'seat')}`
    if (design.tool === 'move') return design.picked ? `${plain('Turn', 'turn', false, 'info')}${away}${extra}` : ''
    const brushes = `<div class="seg" role="group" aria-label="Size">${widths.map(([id, text]) => `<button data-brush="${id}" aria-pressed="${design.brush === id}">${text}</button>`).join('')}</div>`
    if (design.tool === 'erase') return brushes.replace(/<button data-brush="area".*?<\/button>/, '')
    if (design.tool === 'street') return `<div class="chips">${(Object.keys(streets) as Street[]).map((id) => `<button class="pickme" data-street="${id}" aria-pressed="${design.street === id}"><img src="${(swatches[id] ??= swatch(id))}" alt=""><span>${streets[id]}</span></button>`).join('')}</div>${brushes}${plain('Use on all streets', 'repave')}`
    return `<div class="chips decors">${(Object.keys(decors) as Decor[]).filter(mayPlace).map((id) => `<button class="pickme model" data-decor="${id}" aria-pressed="${design.decor === id}">${pic(id)}<span>${decors[id]}</span></button>`).join('')}</div>`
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
      <div class="files">${plain('Starter map', 'first')}${plain('Save to file', 'save')}${plain('Open a file', 'load')}${plain('Clear all', 'wipe', !roads.size && !decor.size && !game.places.length, 'stop')}</div>
      <div class="tray"><div class="options">${options()}</div><div class="line">${tools.map(([id, icon, text]) => `<button class="tile" data-tool="${id}" aria-pressed="${design.tool === id}">${pic(icon)}<span>${text}</span>${id === 'move' && stock ? `<i class="left">${stock}</i>` : ''}</button>`).join('')}<div class="ends">${plain('Undo', 'undo', !design.canUndo)}${plain('Redo', 'redo', !design.canRedo)}${plain('Done', 'done', false, 'go')}</div></div></div>`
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
      const left = got ? [...got.decor].filter(([, name]) => !mayPlace(name)) : []
      for (const [at] of left) got!.decor.delete(at)
      word = got ? `Map opened. Your agents and channels stay. ${left.length ? 'Decorations you did not buy yet were left out. ' : ''}Undo brings the old map back.` : 'That file does not open here. Use a map saved from this town.'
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

  const toggle = (on: boolean, item?: Decor) => {
    if (on === game.designing) return true
    if (!on && design.tray.length) {
      asking = true
      design.use('move')
      return false
    }
    box.hidden = !on
    game.setDesign(on)
    if (item) {
      design.decor = item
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
    first: () => say('Back to the starter map. Undo brings yours back.', () => design.first()),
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
    const { tool, brush, street, decor, act, stock } = hit.dataset
    asking = false
    if (stock) return stock === design.held ? design.use('move') : design.hold(stock)
    if (tool) design.use(tool as Tool)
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
