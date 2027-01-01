import { type ChannelStyle } from '../../../shared/shop'
import { type AgentKind, type FileKind, times } from '../../../shared/town'
import type { AgentStatus, Doing, View } from '../../../shared/agent-events'
import { type Ears, liveOf, waitsFor } from '../state/live'
import { usesTerminal } from '../state/terminal'
import { api } from '../state/store'
import { channels, clock, mine, nameTaken, ownerAt, profileOf, residents, save, saver } from '../state/town'
import { type Game, type Job, twice } from '../world/game'
import { trayOf } from '../world/homes'
import { now } from '../world/plan'
import { timeNames } from '../world/time'
import { makeAgents } from './agents'
import { makeBrowser } from './browser'
import { makeChannels } from './channels'
import { makeCharacter } from './character'
import { makeChat } from './chat'
import type { Span } from './graph'
import { makeHouse } from './house'
import { button, face, find, pic, safe } from './html'
import { houseOf, icons, mansionOf, showPlayer } from './icons'
import { makeLayouts } from './layouts'
import { makeLibrary } from './library'
import { makeManual } from './manual'
import { makeMessages } from './messages'
import { makeMind } from './mind'
import { makeTerminal } from './terminal'
import { startPlanner } from './planner'
import { drawContext, freshLeft, renewLeft, spentLeft } from './left'
import { type Section, makeSettings } from './settings'
import { brains } from '../state/mind'
import { makeShelf } from './shelf'
import { makeShop } from './shop'
import { makeShell } from './shell'
import { makeUpdate } from './update'

/** How the town shows what an agent does. */
const jobs: Partial<Record<AgentStatus, Job>> = { queued: 'wait', thinking: 'work', tool: 'work', needs_user: 'alert', error: 'stuck' }

/** What an agent does with its memories and skills shows for a moment at the thing in its house. */
const glows: Partial<Record<Doing, string>> = { recall: 'memory', remember: 'memory', change: 'memory', forget: 'memory', skill: 'skills', learn: 'skills', unlearn: 'skills' }

const dock = [
  [
    ['agents', 'agent', 'Agents', 'Your AI helpers. Talk with one or create a new one.'],
    ['channels', 'channel', 'Groups', 'Team chats where several agents work together.'],
    ['library', 'book', 'Library', 'All the files your agents made.'],
    ['shop', 'shop', 'Shop', 'Buy things for your houses and your town with Burn.'],
    ['layout', 'layout', 'Layout', 'Change your town. Move houses, roads and trees.']
  ],
  [
    ['me', 'player', 'Find me', 'Bring the view back to you.'],
    ['whole', 'tree', 'Whole town', 'See the whole town at once.']
  ]
]

const tile = ([a, i, t, about]: string[]) => `<button class="tile" data-open="${a}" aria-label="${t}" aria-describedby="tip-${a}">${pic(i)}<span>${t}</span><small class="tip" id="tip-${a}" role="tooltip">${about}</small></button>`
const change = () => `<button class="swap" popovertarget="change" aria-label="Your character" title="Your character"><i></i><i></i><i></i></button>
  <div id="change" class="menu" popover role="group" aria-label="Your character"><button data-open="character" popovertarget="change" popovertargetaction="hide" autofocus>${pic('player')}<span>Change character</span></button></div>`

const drawHud = (hud: HTMLElement) => {
  hud.innerHTML = `<div class="town"><button class="badge" data-open="buildings">${pic('house')}<div><b id="total"></b><span id="kinds"></span></div></button>
    <div class="counts"><p class="count" id="busy" hidden>${pic('hammer')}<b id="working">0</b><span>working</span></p><button class="count need" id="needs" hidden>${pic('alert')}<b id="waiting">0</b><span id="asks"></span></button></div>
    <div class="plate" id="welcome" hidden></div>
    <div class="dock">${dock.map((set) => `<div class="tiles">${set.map((one) => (one[0] === 'me' ? `<div class="me">${tile(one)}${change()}</div>` : tile(one))).join('')}</div>`).join('')}</div>
    <div class="actions" hidden></div></div>
    <div class="inside" hidden><div class="badge"></div><p class="hint">Click a thing to open it.</p><div class="out">${button('Leave', 'main', 'data-open="leave"')}</div></div>
    <div class="corner"><button class="btn plain x" id="gear" data-open="choices" aria-label="App Settings" title="App Settings">${pic('gear')}</button><button class="btn plain x" id="help" data-open="manual" aria-label="Manual" title="Manual: ask your agents about this app"><span>?</span></button></div>
    <button id="time" data-time><span class="faces">${times.map((t) => `<img src="${icons[t]}" alt="" data-face="${t}" draggable="false">`).join('')}</span><span class="when"><b></b><span class="dots">${times.map(() => '<i></i>').join('')}</span></span></button>
    <button class="btn go" id="prompt" data-open="near" hidden></button>`
}

export const startUi = (game: Game) => {
  drawHud(find('#hud'))
  const shell = makeShell(game)
  const { panel, hud, state, tally, badge, close, scroller, enter, leave, frame, apply, tell, hush, attempt, touch, keep, leaveOpen, status, stir, hold, over, whole } = shell
  const [actions, prompt, hour] = ['.actions', '#prompt', '#time'].map((q) => hud.querySelector<HTMLElement>(q)!)
  let calm = 0

  const nextTime = () => times[(times.indexOf(clock.time) + 1) % times.length]
  const setHour = () => {
    const at = times.indexOf(clock.time)
    hour.dataset.time = clock.time
    document.documentElement.dataset.shade = ['evening', 'midnight'].includes(clock.time) ? 'dark' : 'light'
    hour.querySelector('b')!.textContent = timeNames[clock.time]
    hour.querySelectorAll('.dots i').forEach((dot, i) => dot.classList.toggle('on', i === at))
    hour.setAttribute('aria-label', `Time of day: ${timeNames[clock.time]}. Press for ${timeNames[nextTime()]}.`)
    hour.title = `Change to ${timeNames[nextTime()]}`
  }

  const library = makeLibrary(shell)
  const chat = makeChat(shell)
  const house = makeHouse(shell)
  const shelf = makeShelf(shell)
  const mind = makeMind(shell)
  setInterval(freshLeft, 60_000)
  const settings = makeSettings(shell, mind, () => void renewLeft())
  const update = makeUpdate(shell, settings.renew)
  const manual = makeManual(shell)
  const shop = makeShop(shell, (item) => {
    hush()
    if (state.view === 'messages') messages.turn('world')
    close()
    if (game.room) game.leave()
    planner(true, item)
  })
  const character = makeCharacter(shell, (hero) => {
    mine.hero = hero
    showPlayer(hero)
    hud.querySelectorAll<HTMLImageElement>('.me img').forEach((img) => { img.src = icons.player })
    game.dressUp()
    save()
  }, shop.renew)
  const terminal = makeTerminal(shell)
  const browser = makeBrowser(shell, chat.askCards)
  const agents = makeAgents(shell, terminal.refresh)
  const maps = makeLayouts(shell)
  const planner = startPlanner(game, hud, maps, () => {
    frame()
    tally()
  }, (ref, fresh) => {
    const lot = Number(ref.slice(1))
    if (fresh) return agents.create(lot)
    const c = channels.find((o) => o.id === ref)
    if (c) team.remove(c)
    else agents.remove(ownerAt(lot)!)
  }, (ref) => {
    if (ref === 'mine') return { icon: pic('house'), name: 'My house' }
    if (ref === 'library') return { icon: pic('library'), name: 'Library' }
    const c = channels.find((o) => o.id === ref)
    if (c) return { icon: pic('channel'), name: safe(c.name) }
    const owner = ownerAt(Number(ref.slice(1)))!
    return { icon: face(owner), name: safe(owner.name) }
  })
  const team = makeChannels(shell, chat, planner)
  shell.keeper.save = () => (/^(agent|look) /.test(state.showing) ? agents.save() : team.save())
  const messages = makeMessages(shell, (on) => game.rest(on), (id, calm) => {
    const agent = residents.find((r) => r.id === id)
    if (agent) chat.chat(agent, calm)
    else team.show(id, calm)
  })

  /** Opens whatever a button or a thing in a room stands for. */
  const openThing = (what: string) => {
    const { picked } = state
    const place = game.room?.place
    const agent = residents.find((r) => r.id === (place ? place.owner?.id : picked?.id.replace(/^home-/, '')))
    if (what === 'near') return game.act()
    if (what === 'manual') return manual.show()
    if (what === 'none') return game.select(null)
    if (what === 'leave') return leave()
    if (what === 'me') return game.findMe()
    if (what === 'whole') return game.whole()
    if (what === 'layout') {
      close()
      planner(true)
      return
    }
    if (what === 'buildings') return house.buildings()
    if (what === 'choices') return settings.show()
    if (what === 'connect') return settings.welcome()
    if (what === 'agents') return agents.list()
    if (what === 'channels') return team.list()
    if (what === 'library') return library.list()
    if (what === 'shop') return shop.show()
    if (what === 'character') return character.show()
    if (what.startsWith('files-')) return library.shelf(what.slice(6))
    if (agent && what === 'memory') return shelf.memory(agent)
    if (what === 'skills') return shelf.skillPage(agent?.id ?? 'me')
    if (place && !agent && what === 'memory') return shelf.notes()
    const spot = game.places.find((p) => p.id === picked?.id)
    if (!place && spot?.channel) {
      if (what === 'enter') return team.show(spot.id)
      if (what === 'call') return team.call(spot.id)
    }
    if (what === 'enter') return picked ? enter(agent ? `home-${agent.id}` : picked.id) : undefined
    if (what === 'talk' && agent) return chat.chat(agent)
    if (agent) return ['tasks', 'routines'].includes(what) ? house.agentThing(agent, what) : agents.show(agent.id)
    house.settings()
  }

  /** Goes back to the page you came from, or closes the window when there is none. */
  const back = () => {
    keep()
    const from = state.trail.pop()
    if (!from) return close()
    Object.assign(state, { showing: '', yes: null, draft: null, born: null, touched: false })
    const [page, id] = from.page.split(' ')
    const agent = residents.find((r) => r.id === id)
    if (page === 'agent') agents.show(id)
    else if (page === 'look') agents.appearance(id)
    else if (page === 'channel') return channels.some((c) => c.id === id) ? team.edit(id) : close()
    else if (page === 'chat' && agent) chat.chat(agent)
    else if (page === 'chat') (id.includes('.') ? chat.peek : team.show)(id)
    else if (page === 'memory' && agent) shelf.memory(agent)
    else if (page === 'file') library.show(Number(id))
    // It shows the page once it has read the skills.
    else if (page === 'skills') return shelf.skillPage(agent?.id ?? 'me')
    else if (page === 'inside') return shelf.again()
    else if (page === 'usage') return mind.usage(id)
    else if (page === 'files') library.list()
    else openThing(page === 'notes' ? 'memory' : page)
    // What was open is gone.
    if (!state.showing) return close()
    const list = scroller()
    if (list) list.scrollTop = from.top
  }

  game.onOpen = openThing
  game.onDoor = (id) => (channels.some((c) => c.id === id) ? team.show(id) : enter(id))
  game.onExit = leave
  game.onNear = (pick, name) => {
    prompt.hidden = !pick
    if (pick) prompt.innerHTML = `<kbd>E</kbd><span>${game.room ? (pick.kind === 'person' ? 'Talk to ' : 'Open ') : channels.some((c) => c.id === pick.id) ? 'Open group: ' : 'Go in: '}${safe(name)}</span>`
  }
  game.onPick = (pick) => {
    state.picked = pick
    actions.hidden = !pick
    document.body.classList.toggle('chosen', Boolean(pick))
    if (!pick) return
    // The second click of a double click must not land on a button that just appeared.
    actions.inert = true
    clearTimeout(calm)
    calm = window.setTimeout(() => (actions.inert = false), twice + 250)
    const place = game.places.find((p) => p.id === pick.id)
    const agent = residents.find((a) => a.id === (place ? place.owner?.id : pick.id))
    const tiles = agent ? [['talk', 'chat', 'Talk'], ['enter', 'house', 'Go in']]
      : place?.channel ? [['enter', 'chat', 'Talk'], ['call', 'channel', 'Call all']]
        : [['enter', 'house', 'Go in'], ...(pick.id === 'library' ? [['library', 'page', 'Files']] : [])]
    const design = place && (agent ? houseOf(agent) : place.id === 'mine' ? mansionOf(mine.color) : place.id === 'library' ? icons.library : '')
    const image = design ? `<img class="design" src="${design}" alt="" draggable="false">` : agent ? face(agent) : badge(place!)
    actions.innerHTML = `<div class="who">${image}<div><b>${safe(place?.name ?? agent!.name)}</b><span>${agent ? `House ${agent.slot + 1}. ${status(agent.id)}` : safe(place!.about)}</span></div></div><div class="tiles">${tiles.map(([a, i, t]) => `<button class="tile" data-open="${a}">${pic(i)}<span>${t}</span></button>`).join('')}</div><button class="btn plain x" data-open="none" aria-label="Close">✕</button>`
  }
  game.onCount = (working, needs) => {
    find('#working').textContent = String(working)
    find('#waiting').textContent = String(needs)
    find('#asks').textContent = needs === 1 ? 'needs you' : 'need you'
    find('#busy').hidden = !working
    find('#needs').hidden = !needs
  }

  setInterval(() => { if (!document.hidden) stir() }, 300)

  document.addEventListener('click', (e) => {
    const hit = (e.target as HTMLElement).closest<HTMLButtonElement>('button')
    if (e.target === panel) return state.touched || (state.view === 'messages' && !whole()) ? undefined : close()
    const beside = state.view === 'messages' && !panel.hidden
    if (beside && over.matches && (e.target as HTMLElement).closest('#talk') && !hit?.matches('.pc')) {
      if (!leaveOpen()) close()
      return
    }
    if (!hit) return
    keep()
    if (browser.press(hit.dataset)) return
    state.outside = Boolean(hit.closest('#desk, #talk'))
    if (e.detail && (hit === hour || hit.dataset.view || hit.dataset.knob)) hit.blur()
    if ('update' in hit.dataset) return update.press()
    if (hit.dataset.knob) return messages.press(hit.dataset.knob, hit.dataset.at)
    const exits = state.showing === 'choices' && !hit.hasAttribute('aria-current') ? ['back', 'settings'] : []
    if (exits.some((key) => key in hit.dataset) && leaveOpen()) return
    if (hit.closest('#desk, #talk header, #talk .said, #talk [data-settings]') && !('extra' in hit.dataset) && !hit.matches('.brain, [data-older], [data-starter], [data-kill], [data-photo], [data-copy]') && leaveOpen()) return
    if (beside && state.outside && [`agent ${hit.dataset.agent}`, `channel ${hit.dataset.edit}`, hit.dataset.open].includes(state.showing)) return close()
    if (hit.dataset.view) return messages.turn(hit.dataset.view as View)
    if (agents.press(hit.dataset) || chat.press(hit.dataset) || terminal.press(hit.dataset) || shelf.press(hit.dataset) || library.press(hit.dataset) || shop.press(hit.dataset) || character.press(hit.dataset) || maps.press(hit.dataset) || messages.groups.press(hit.dataset, hit)) return
    const { find: seekId, tone, task, rule, folder, channel: group, edit, scrap, call: ring, member, lead, meet, paint, agent, shape, fire, talk, hat, kind, by, join, part, unkey, pair, usage, memories, skills, settings: section, brain } = hit.dataset
    const { draft, born } = state
    if (hit.classList.contains('switch')) hit.setAttribute('aria-checked', String(hit.getAttribute('aria-checked') !== 'true'))
    if ((born && (paint ?? hat)) ?? (draft && (paint ?? member ?? lead ?? meet))) touch()
    if (hit === hour) {
      game.setTime(nextTime())
      save()
      setHour()
    } else if (hit.dataset.open) openThing(hit.dataset.open)
    else if ('close' in hit.dataset) {
      if (!leaveOpen()) close()
    }
    else if ('back' in hit.dataset) back()
    else if ('extra' in hit.dataset) {
      const extra = find('#extra')
      extra.hidden = !extra.hidden
      hit.setAttribute('aria-expanded', String(!extra.hidden))
    } else if (join) settings.connect(join, 'account')
    else if (part) settings.disconnect(part)
    else if (unkey) settings.removeKey(unkey)
    else if (hit.dataset.rekey) settings.connect(hit.dataset.rekey, 'key')
    else if (section) settings.show(section as Section)
    else if (hit.dataset.span) settings.look(Number(hit.dataset.span) as Span)
    else if (brain) mind.pick(brain)
    else if ('root' in hit.dataset) attempt(() => api().app.openFolder(), () => {})
    else if (usage) mind.usage(usage)
    else if (hit.dataset.wipe) browser.wipe(hit.dataset.wipe)
    else if ('surf' in hit.dataset && born) {
      born.browser = !born.browser
      touch()
    } else if (hit.dataset.looks) agents.appearance(hit.dataset.looks)
    else if (memories) shelf.memory(residents.find((r) => r.id === memories)!)
    else if (skills) shelf.skillPage(skills)
    else if (by) library.reset({ who: by })
    else if (kind !== undefined) {
      hit.parentElement!.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === hit)))
      hold()
      library.sift({ kind: kind as FileKind | '' })
    } else if (hit.id === 'needs') game.nextAlert()
    else if ('yes' in hit.dataset) {
      const act = state.yes
      close()
      act?.()
    } else if ('hush' in hit.dataset) hush()
    else if ('undo' in hit.dataset) {
      const undo = state.back
      const [page, id] = state.showing.split(' ')
      const stays = ['memory', 'skills', 'notes'].includes(page)
      hush()
      if (!stays) close()
      if (undo) attempt(undo, (back) => {
        apply()
        // The page is still open and shows what came back.
        const agent = residents.find((r) => r.id === id)
        if (page === 'memory' && agent) shelf.memory(agent)
        else if (page === 'skills') shelf.skillPage(agent?.id ?? 'me')
        else if (stays) openThing('memory')
        tell(back ? 'Everything is back.' : 'There is no free place for that now.')
      })
    } else if (folder) attempt(() => api().agents.openFolder({ id: folder }), () => {})
    else if (hit.closest('.inbox') && (talk ?? group)) {
      const id = (talk ?? group)!
      state.follow = beside && !over.matches && id !== state.chat && /^(agent|channel) /.test(state.showing)
      messages.show(id)
      if (state.follow) {
        state.follow = false
        if (talk) agents.show(id)
        else team.edit(id)
      }
    } else if (group) {
      state.draft = null
      team.show(group)
    } else if (edit !== undefined) team.edit(edit)
    else if (scrap) team.remove(channels.find((c) => c.id === scrap)!)
    else if (ring) team.call(ring)
    else if (agent) agents.show(agent)
    else if (shape !== undefined) agents.create()
    else if (fire) agents.remove(residents.find((r) => r.id === fire)!)
    else if (pair) chat.peek(pair)
    else if (talk) chat.chat(residents.find((r) => r.id === talk)!)
    else if (born && hat) agents.wear(hat as AgentKind)
    else if (draft && member) team.toggleMember(member)
    else if (draft && lead) team.setLead(lead)
    else if (draft && meet) team.meetIn(meet as ChannelStyle)
    else if ((draft ?? born) && paint) {
      (draft ?? born)!.color = paint
      if (born) agents.restyle()
      panel.querySelectorAll<HTMLElement>('[data-paint]').forEach((b) => b.setAttribute('aria-pressed', String(b === hit)))
    } else if (seekId) {
      close()
      if (game.room) game.leave()
      frame()
      game.look(seekId)
      if (!game.designing) game.select({ kind: 'place', id: seekId })
    } else if (tone) {
      mine.color = tone
      apply()
      openThing('settings')
    } else if (task) {
      const [id, i] = task.split(':')
      const item = profileOf(residents.find((a) => a.id === id)!).tasks[Number(i)]
      item[1] = !item[1]
      hit.setAttribute('aria-checked', String(item[1]))
      save()
    } else if (rule) {
      const [id, i] = rule.split(':')
      const item = profileOf(residents.find((a) => a.id === id)!).switches[Number(i)]
      item[1] = !item[1]
      save()
    }
  })

  document.addEventListener('toggle', (e) => {
    if ((e.target as HTMLElement).id === 'brain' && e.newState === 'open') mind.seen()
  }, true)
  document.addEventListener('input', (e) => {
    const field = e.target as HTMLInputElement
    field.setCustomValidity('')
    if (field.id === 'look') return messages.search(field.value)
    const writing = field.closest<HTMLElement>('.write')
    if (writing) return field.type === 'file' ? undefined : chat.typed(writing, field.value)
    if (field.id === 'level') return mind.slide(field, false)
    if (field.id === 'which') return mind.search(field.value)
    if (field.id === 'seek') return state.draft ? team.search(field.value) : messages.groups.search(field.value)
    if (['shape', 'edit', 'write', 'notes', 'agent', 'channel', 'group'].includes(state.showing.split(' ')[0])) touch(true, true)
    if (field.closest('[data-form=key]')) return settings.typed()
    if (field.closest('#panel')) hold()
    if (field.id === 'maker') return library.sift({ who: field.value })
    if (field.id !== 'search') return
    if (state.showing === 'files') library.sift({ word: field.value })
    else if (state.showing === 'agents') agents.search(field.value)
    else if (state.showing === 'manual') manual.search(field.value)
    else if (state.showing === 'channels') team.find(field.value)
    else if (state.showing.startsWith('memory ')) shelf.searchMemory(field.value)
    else house.search(field.value)
  })

  document.addEventListener('change', (e) => {
    if (e.target instanceof HTMLInputElement && e.target.id === 'level') return mind.slide(e.target, true)
    if (e.target instanceof HTMLInputElement && e.target.dataset.photoOf) return agents.shoot(e.target)
    const field = e.target as HTMLSelectElement
    if (field.closest('[data-of=terminal]')) return terminal.change(field)
    if (field.dataset.staff) return mind.assign(field.dataset.staff, field.value)
    if (!field.dataset.mind) return
    if (field.closest('[data-of=town]')) return settings.pick(field.dataset.mind, field.value)
    const { born } = state
    mind.change(field, born?.mind ?? null, (next) => {
      born!.mind = next
      touch()
    })
  })

  document.addEventListener('submit', (e) => {
    e.preventDefault()
    const form = e.target as HTMLElement
    if (form.dataset.form === 'chat') return chat.post(form)
    if (form.dataset.form === 'visit') return browser.visit(form.querySelector('input')!.value.trim())
    if (shelf.submit(form)) return
    if (/^(agent|channel) /.test(state.showing) && ['agent', 'draft'].includes(form.dataset.form!)) return keep()
    const input = form.querySelector('input')!
    if (form.dataset.form === 'key') return input.value.trim() ? settings.connect(form.dataset.provider!, 'key', input.value.trim()) : input.focus()
    const text = input.value.trim()
    if (form.dataset.form === 'group') return messages.groups.settle(text, input)
    if (form.dataset.form === 'agent') {
      const area = form.querySelector('textarea')!
      const wrong = (field: HTMLInputElement | HTMLTextAreaElement, why: string) => {
        field.setCustomValidity(why)
        field.reportValidity()
      }
      if (!text || nameTaken(text)) return wrong(input, text ? 'Another agent has this name.' : 'Write a name.')
      if (!area.value.trim()) return wrong(area, 'Write what this agent should do.')
      return agents.settle(text, area.value.trim(), (id) => chat.chat(residents.find((r) => r.id === id)!))
    }
    if (!text) return
    if (form.dataset.form === 'draft' && state.draft) team.settle(text)
  })

  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.isComposing || document.querySelector('select:open, :popover-open, dialog[open]')) return
    if (!panel.hidden || state.chat) {
      if (!messages.resting() && !leaveOpen()) close()
    }
    else if (state.view === 'messages') return
    else if (game.design.held) game.design.use('move')
    else if (game.designing) planner(false)
    else if (game.room) leave()
    else game.select(null)
  })

  tally()
  setHour()
  close()
  game.select(null)
  game.show('village')
  frame()
  if (trayOf(now.plan).length) planner(true)
  else if (brains.settings.view === 'messages') messages.turn('messages')
  messages.draw()
  /** The town and the open chat show what the agents do. */
  const ears: Ears = {
    agent: (id, event) => {
      const live = liveOf(id)
      const where = live?.task?.where
      game.setJob(id, jobs[live?.status ?? 'idle'] ?? null, where?.kind === 'channel' ? where.id : null)
      game.setTerminal(id, usesTerminal(live))
      const thing = event?.type === 'tool_use' && glows[event.name]
      if (thing) game.glow(id, thing)
      chat.hear(event)
      if (event?.type !== 'text_delta') messages.draw()
      if (event?.type === 'status' && ['idle', 'done', 'error'].includes(event.status)) spentLeft()
    },
    message: (thread, message) => {
      if (thread.kind === 'channel') game.renote(thread.id)
      chat.added(thread)
      messages.heard(thread, message)
    },
    chain: () => {
      game.recall(waitsFor)
      chat.hear()
    },
    fill: drawContext,
    walk: (walk) => game.errand(walk),
    rule: (id, before, now) => {
      // Instructions you are editing right now get the new rule too, so saving them does not lose it.
      const field = panel.querySelector<HTMLTextAreaElement>('#aguide')
      if (field && state.born?.id === id && now.startsWith(before.trimEnd())) field.value = field.value.trimEnd() + now.slice(before.trimEnd().length)
      agents.heard(id)
    },
    shelf: (id) => {
      shelf.heard(id)
      agents.heard(id)
    },
    files: library.heard,
    burn: character.renew,
    pages: browser.hear
  }
  void update.start()
  void settings.refresh().then(() => {
    if (brains.providers.length && brains.providers.every((p) => !p.way) && (!state.showing || messages.resting()) && !game.designing) settings.welcome()
  })
  /** Saves everything that is still open. Resolves when it is on disk. */
  const store = async () => {
    keep()
    await Promise.all([team.stored(), saver.flush()])
  }
  return { ...shell, ears, store }
}
