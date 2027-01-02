import { type Decor, type Street } from '../../../shared/town'
import { ownerAt, save as store } from '../state/town'
import { leftOf, leftText, mayPave, mayPlace, myStreets, numberOf, onlyMine } from '../state/purse'
import type { Brush, Tool } from '../world/design'
import type { Game } from '../world/game'
import { decors, isStreet, now, read, streets, write } from '../world/plan'
import { whose } from '../world/village'
import { pic, safe } from './html'
import { pavingOf } from './icons'
import type { Layouts } from './layouts'

const tools: [Tool, string, string][] = [['move', 'house', 'Move'], ['street', 'road', 'Streets'], ['decor', 'tree', 'Decorate'], ['erase', 'broom', 'Erase']]
const widths: [Brush, string][] = [['thin', 'Narrow'], ['wide', 'Wide'], ['area', 'Fill area']]
const help: Record<Tool, string> = {
  move: 'Drag a house to move it. Click it to turn it.',
  street: 'Drag on the grass to draw a street.',
  decor: 'Pick one below, then click the grass.',
  erase: 'Drag over streets or decorations to remove them.'
}
const placing = 'Pick one below, then click the grass.'
const plain = (text: string, act: string, off = false, tone = 'plain') => `<button class="btn ${tone}" data-act="${act}" ${off ? 'disabled' : ''}><span>${text}</span></button>`

export const startPlanner = (game: Game, hud: HTMLElement, maps: Layouts, onChange: () => void, onBuild: (lot: number) => void, card: (ref: string) => { icon: string; name: string }) => {
  const { design } = game
  const box = document.createElement('div')
  box.className = 'planner'
  box.hidden = true
  hud.append(box)
  let saved = true
  let word = ''
  let asking = false
  let more = false

  const lotOf = (ref: string | null) => (ref && /^h\d+$/.test(ref) ? Number(ref.slice(1)) : -1)
  const things = (n: number) => `${n} ${n === 1 ? 'thing is' : 'things are'} still in the tray`
  const badgeOf = (item: Decor | Street, name: string) => {
    const cells = isStreet(item) ? now.plan.roads : now.plan.decor
    const left = leftOf(item, cells)
    const text = leftText(item, cells)
    return { says: `title="${text}" aria-label="${name}, ${text}"`, badge: `<i class="have ${left ? '' : 'zero'}">${numberOf(left)}</i>` }
  }
  const streetParts = () => {
    const kinds = (Object.keys(streets) as Street[]).filter(mayPave).map((id) => {
      const { says, badge } = badgeOf(id, streets[id])
      return `<button class="pickme" data-street="${id}" aria-pressed="${design.street === id}" ${says}><img src="${pavingOf(id)}" alt=""><span>${streets[id]}</span>${badge}</button>`
    }).join('')
    const sizes = widths.map(([id, text]) => `<button class="pickme" data-brush="${id}" aria-pressed="${design.brush === id}"><i class="lawn ${id}"><i style="background-image:url(${pavingOf(design.street)})"></i></i><span>${text}</span></button>`).join('')
    return `<div class="chips decors" role="group" aria-label="Streets">${kinds}</div><div class="sizes"><div class="chips" role="group" aria-label="Size">${sizes}</div>${plain('Use on all streets', 'repave')}</div>`
  }
  const eraseParts = () => `<div class="seg" role="group" aria-label="Size">${widths.filter(([id]) => id !== 'area').map(([id, text]) => `<button data-brush="${id}" aria-pressed="${design.brush === id}">${text}</button>`).join('')}</div>`
  const decorParts = () => {
    const items = (Object.keys(decors) as Decor[]).filter(mayPlace).map((id) => {
      const { says, badge } = badgeOf(id, decors[id])
      return `<button class="pickme model" data-decor="${id}" aria-pressed="${design.decor === id}" ${says}>${pic(id)}<span>${decors[id]}</span>${badge}</button>`
    }).join('')
    return `<div class="chips decors" role="group" aria-label="Decorations">${items}</div>`
  }
  const options = () => {
    const stock = design.tray
    if (asking && stock.length) return `<p>${things(stock.length)}. Everything needs a place before you finish.</p>${plain('Place all for me', 'seat', false, 'go')}${plain('Keep editing', 'keep')}`
    const lot = lotOf(design.picked)
    const extra = lot >= 0 && !ownerAt(lot) ? plain('Create New Agent here', 'build', false, 'go') : ''
    const name = design.picked ? `<b class="whom">${safe(whose(design.picked))}</b>` : ''
    const away = design.picked ? plain(lot >= 0 && !ownerAt(lot) ? 'Remove this place' : 'Put in tray', 'store', false, 'main') : ''
    if (design.tool === 'move' && stock.length) return `<div class="chips stock">${stock.map((ref) => {
      const { icon, name } = card(ref)
      return `<button class="pickme model" data-stock="${ref}" aria-pressed="${design.held === ref}">${icon}<span>${name}</span></button>`
    }).join('')}</div>${name}${plain('Turn', 'turn', !design.picked && !design.held, 'info')}${away}${extra}${design.picked ? '' : plain('Place all for me', 'seat')}`
    if (design.tool === 'move') return design.picked ? `${name}${plain('Turn', 'turn', false, 'info')}${away}${extra}` : ''
    if (design.tool === 'erase') return eraseParts()
    return design.tool === 'street' ? streetParts() : decorParts()
  }

  const draw = () => {
    if (box.hidden) return
    const active = document.activeElement instanceof HTMLElement && box.contains(document.activeElement) ? { ...document.activeElement.dataset } : null
    const stock = design.tray.length
    const { scrollLeft = 0, scrollTop = 0 } = box.querySelector('.stock, .decors') ?? {}
    const { roads, decor } = now.plan
    const cut = game.places.filter((p) => !p.joined).length
    const state = word || design.note || (stock ? `${stock} left to place` : cut ? `${cut} ${cut === 1 ? 'place has' : 'places have'} no street at the door` : saved ? 'Saved' : 'Saving does not work right now. Press More, then Save to file.')
    box.innerHTML = `<div class="plate"><h2>Layout</h2><p>${design.tool === 'move' && stock ? placing : help[design.tool]}</p><p class="state ${design.note || (!word && !stock && (cut || !saved)) ? 'warn' : ''}" role="status">${state}</p></div>
      <div class="files">${plain('Ready layouts', 'ready', false, 'main')}<button class="btn plain" data-act="more" aria-expanded="${more}"><span>More</span></button>${more ? `<div class="spare">${plain('Save to file', 'save')}${plain('Open a file', 'load')}${plain('Clear all', 'wipe', !roads.size && !decor.size && !game.places.length, 'stop')}</div>` : ''}</div>
      <div class="tray"><div class="options">${options()}</div><div class="line"><div class="kit">${tools.map(([id, icon, text]) => `<button class="tile" data-tool="${id}" aria-pressed="${design.tool === id}">${pic(icon)}<span>${text}</span>${id === 'move' && stock ? `<i class="left">${stock}</i>` : ''}</button>`).join('')}</div><div class="ends">${plain('Undo', 'undo', !design.canUndo)}${plain('Redo', 'redo', !design.canRedo)}${plain('Done', 'done', false, 'go')}</div></div></div>`
    if (active) for (const [name, value] of Object.entries(active)) box.querySelector<HTMLElement>(`[data-${name}="${value}"]`)?.focus()
    const line = box.querySelector('.stock, .decors')
    if (!line) return
    line.scrollLeft = scrollLeft
    line.scrollTop = scrollTop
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
      const paved = got && myStreets(got.roads)
      if (got && paved) got.roads = paved.roads
      word = got ? `Map opened. Your agents and groups stay. ${left ? `${left === 1 ? 'One decoration was' : `${left} decorations were`} left out, because you have no more of them or the town is full. ` : ''}${paved?.swapped ? `Streets you do not have enough of have another look now. ` : ''}${paved?.lost ? `${paved.lost} street squares were left out. ` : ''}Undo brings the old map back.` : 'That file does not open here. Use a map saved from this town.'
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
    more = false
    game.setDesign(on)
    if (item && isStreet(item)) {
      design.street = item
      design.use('street')
    } else if (item) {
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
    done: () => { toggle(false) }, save, load, more: draw,
    build: () => { if (lotOf(design.picked) >= 0) onBuild(lotOf(design.picked)) }
  }

  box.addEventListener('click', (e) => {
    const hit = (e.target as HTMLElement).closest('button')
    if (!hit) return
    e.stopPropagation()
    const { tool, brush, street, decor, act, stock } = hit.dataset
    asking = false
    more = act === 'more' && !more
    if (stock) return stock === design.held ? design.use('move') : design.hold(stock)
    if (tool) design.use(tool as Tool)
    if (brush) design.brush = brush as Brush
    if (street) design.street = street as Street
    if (decor) design.decor = decor as Decor
    if (act) return acts[act]()
    draw()
  })
  const fold = () => {
    more = false
    draw()
  }
  addEventListener('pointerdown', (e) => { if (more && !(e.target as HTMLElement).closest?.('.files')) fold() }, true)
  box.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !more) return
    e.stopPropagation()
    fold()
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
