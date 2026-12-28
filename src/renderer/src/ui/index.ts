import { type AgentKind, type FileKind, times } from '../../../shared/town'
import type { AgentStatus, Doing } from '../../../shared/agent-events'
import { type Ears, liveOf, waitsFor } from '../state/live'
import { api } from '../state/store'
import { type Resident, channels, clock, mine, nameTaken, ownerAt, profileOf, residents, save } from '../state/town'
import { type Game, type Job, statusText, twice } from '../world/game'
import { trayOf } from '../world/homes'
import { now } from '../world/plan'
import { timeNames } from '../world/time'
import { makeAgents } from './agents'
import { makeChannels } from './channels'
import { makeChat } from './chat'
import { makeHouse } from './house'
import { button, face, find, pic, safe } from './html'
import { icons } from './icons'
import { makeLibrary } from './library'
import { makeMind } from './mind'
import { startPlanner } from './planner'
import { makeShelf } from './shelf'
import { makeShell } from './shell'

/** How the town shows what an agent does. */
const jobs: Partial<Record<AgentStatus, Job>> = { queued: 'wait', thinking: 'work', tool: 'work', needs_user: 'alert', error: 'stuck' }

/** What an agent does with its memories and skills shows for a moment at the thing in its house. */
const glows: Partial<Record<Doing, string>> = { recall: 'memory', remember: 'memory', change: 'memory', forget: 'memory', skill: 'skills', learn: 'skills' }

const drawHud = (hud: HTMLElement) => {
  hud.innerHTML = `<div class="town"><button class="badge" data-open="buildings">${pic('house')}<div><b id="total"></b><span id="kinds"></span></div></button>
    <div class="counts" id="counts"><p class="count go">${pic('hammer')}<b id="working">0</b><span>working</span></p><button class="count main" id="needs">${pic('alert')}<b id="waiting">0</b><span>needs you</span></button></div>
    <p class="demo" id="demo"></p>
    <p class="hint">Double click a house to go in. Scroll to zoom. Right click to walk. Hold left click to move the map.</p>
    <div class="dock">${[['me', 'player', 'Find me'], ['agents', 'group', 'Agents'], ['channels', 'chat', 'Channels'], ['library', 'book', 'Library'], ['layout', 'layout', 'Layout'], ['whole', 'tree', 'Whole town']].map(([a, i, t]) => `<button class="tile" data-open="${a}">${pic(i)}<span>${t}</span></button>`).join('')}</div>
    <div class="actions" hidden></div></div>
    <div class="inside" hidden><div class="badge"></div><p class="hint">Left click a thing to open it. Right click to walk. Step on the mat to go out.</p><div class="out">${button('Leave', 'stop', 'data-open="leave"')}</div></div>
    <button id="time" data-time><span class="faces">${times.map((t) => `<img src="${icons[t]}" alt="" data-face="${t}" draggable="false">`).join('')}</span><span class="when"><b></b><span class="dots">${times.map(() => '<i></i>').join('')}</span></span></button>
    <button class="btn go" id="prompt" data-open="near" hidden></button>`
}

export const startUi = (game: Game) => {
  drawHud(find('#hud'))
  const shell = makeShell(game)
  const { panel, hud, state, tally, badge, close, scroller, enter, leave, frame, apply, tell, hush, attempt } = shell
  const [actions, prompt, hour] = ['.actions', '#prompt', '#time'].map((q) => hud.querySelector<HTMLElement>(q)!)
  let calm = 0

  const nextTime = () => times[(times.indexOf(clock.time) + 1) % times.length]
  const setHour = () => {
    const at = times.indexOf(clock.time)
    hour.dataset.time = clock.time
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
  const agents = makeAgents(shell)
  const planner = startPlanner(game, hud, () => {
    frame()
    tally()
  }, (ref, fresh) => {
    const lot = Number(ref.slice(1))
    if (fresh) return agents.edit('', lot)
    const c = channels.find((o) => o.id === ref)
    if (c) team.remove(c)
    else agents.remove(ownerAt(lot)!)
  }, (ref) => {
    if (ref === 'mine') return { icon: pic('house'), name: 'My house' }
    if (ref === 'library') return { icon: pic('library'), name: 'Library' }
    const c = channels.find((o) => o.id === ref)
    if (c) return { icon: pic('chat'), name: safe(c.name) }
    const owner = ownerAt(Number(ref.slice(1)))!
    return { icon: face(owner), name: safe(owner.name) }
  })
  const team = makeChannels(shell, chat, planner)

  /** Opens whatever a button or a thing in a room stands for. */
  const openThing = (what: string) => {
    const { picked } = state
    const place = game.room?.place
    const agent = residents.find((r) => r.id === (place ? place.owner?.id : picked?.id))
    if (what === 'near') return game.act()
    if (what === 'leave') return leave()
    if (what === 'me') return game.findMe()
    if (what === 'whole') return game.whole()
    if (what === 'layout') {
      close()
      planner(true)
      return
    }
    if (what === 'buildings') return house.buildings()
    if (what === 'ai') return mind.show()
    if (what === 'agents') return agents.list()
    if (what === 'channels') return team.list()
    if (what === 'library') return library.list()
    if (what.startsWith('files-')) return library.shelf(what.slice(6))
    if (agent && what === 'memory') return shelf.memory(agent)
    if (what === 'skills') return shelf.skillPage(agent?.id ?? 'me')
    if (place && !agent && what === 'tasks') return house.tasks()
    if (place && !agent && what === 'memory') return shelf.study()
    const spot = game.places.find((p) => p.id === picked?.id)
    if (what === 'delete') {
      const target = agent ?? spot?.owner
      if (target) agents.remove(target)
      else if (spot?.channel) team.remove(spot.channel)
      return
    }
    if (what === 'edit' && (agent || spot?.owner)) return agents.edit((agent ?? spot!.owner)!.id)
    if (!place && spot?.channel) {
      if (what === 'enter') return team.show(spot.id)
      if (what === 'call') return team.call(spot.id)
      if (what === 'edit') return team.edit(spot.id)
    }
    if (what === 'enter') return picked ? enter(agent ? `home-${agent.id}` : picked.id) : undefined
    if (what === 'visit') return picked ? game.visit(picked) : undefined
    if (what === 'talk' && agent) return chat.chat(agent)
    if (agent) return house.agentThing(agent, what)
    house.settings()
  }

  /** Goes back to the page you came from, or closes the window when there is none. */
  const back = () => {
    const from = state.trail.pop()
    if (!from) return close()
    Object.assign(state, { showing: '', yes: null, draft: null, born: null })
    const [page, id] = from.page.split(' ')
    const agent = residents.find((r) => r.id === id)
    if (page === 'agent') agents.show(id)
    else if (page === 'chat' && agent) chat.chat(agent)
    else if (page === 'chat') (id.includes('.') ? chat.peek : team.show)(id)
    else if (page === 'memory' && agent) shelf.memory(agent)
    else if (page === 'file') library.show(Number(id))
    // It shows the page once it has read the skills.
    else if (page === 'skills' || page === 'inside') return openThing('skills')
    else if (page === 'usage') return mind.usage(id ?? '')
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
    if (pick) prompt.innerHTML = `<kbd>E</kbd><span>${game.room ? (pick.kind === 'person' ? 'Talk to ' : 'Open ') : channels.some((c) => c.id === pick.id) ? 'Open channel: ' : 'Go in: '}${safe(name)}</span>`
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
    const agent = residents.find((a) => a.id === pick.id)
    const place = game.places.find((p) => p.id === pick.id)
    const tiles = place?.channel ? [['enter', 'chat', 'Open'], ['call', 'group', 'Call all'], ['visit', 'house', 'Walk there'], ['edit', 'gear', 'Edit'], ['delete', 'bin', 'Delete']] : [...(agent ? [['talk', 'chat', 'Talk']] : []), ['enter', 'house', agent ? 'See house' : 'Go in'], ...(pick.id === 'library' ? [['library', 'page', 'Files']] : []), ['visit', 'group', 'Walk there'], ...(agent || place?.owner ? [['edit', 'gear', 'Edit'], ['delete', 'bin', 'Delete']] : [])]
    actions.innerHTML = `<div class="who">${agent ? face(agent) : badge(place!)}<div><b>${safe(agent?.name ?? place!.name)}</b><span>${agent ? `<i id="now">${statusText[game.statusOf(agent.id)]}</i>. ${safe(agent.trait)}` : safe(place!.about)}</span></div></div><div class="tiles">${tiles.map(([a, i, t]) => `<button class="tile" data-open="${a}">${pic(i)}<span>${t}</span></button>`).join('')}</div>`
  }
  game.onCount = (working, needs) => {
    find('#working').textContent = String(working)
    find('#waiting').textContent = String(needs)
  }

  const setText = (el: Element | null, text: string) => { if (el && el.textContent !== text) el.textContent = text }
  setInterval(() => {
    if (document.hidden) return
    if (state.picked?.kind === 'person') setText(document.querySelector('#now'), statusText[game.statusOf(state.picked.id)])
  }, 300)

  /** Changes the agent whose house you are in. */
  const change = (edit: (look: Resident) => void) => {
    const look = residents.find((r) => r.id === game.room?.place.owner?.id)
    if (!look) return
    edit(look)
    apply()
    openThing('settings')
  }

  document.addEventListener('click', (e) => {
    const hit = (e.target as HTMLElement).closest<HTMLElement>('button')
    if (e.target === panel) return state.born ? undefined : close()
    if (!hit) return
    if (chat.press(hit.dataset) || shelf.press(hit.dataset) || library.press(hit.dataset)) return
    const { find: seekId, enter: into, tone, task, rule, channel: group, edit, scrap, remove, mine: done, call: ring, member, lead, paint, agent, shape, fire, talk, hat, kind, by, unkey, pair, usage, memories } = hit.dataset
    const own = game.room?.place.owner && profileOf(game.room.place.owner)
    const { draft, born } = state
    if (hit.classList.contains('switch')) hit.setAttribute('aria-checked', String(hit.getAttribute('aria-checked') !== 'true'))
    if (hit === hour) {
      game.setTime(nextTime())
      save()
      setHour()
    } else if (hit.dataset.open) openThing(hit.dataset.open)
    else if ('close' in hit.dataset) close()
    else if ('back' in hit.dataset) back()
    else if ('extra' in hit.dataset) {
      const extra = panel.querySelector<HTMLElement>('#extra')!
      extra.hidden = !extra.hidden
      hit.setAttribute('aria-expanded', String(!extra.hidden))
    } else if (unkey) mind.setKey(unkey, null)
    else if (usage !== undefined) mind.usage(usage)
    else if (memories) shelf.memory(residents.find((r) => r.id === memories)!)
    else if (by) library.reset({ who: by })
    else if (kind !== undefined) {
      hit.parentElement!.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === hit)))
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
        else if (stays) openThing(page === 'skills' ? 'skills' : 'memory')
        tell(back ? 'Everything is back.' : 'There is no free place for that now.')
      })
    } else if ('folder' in hit.dataset) {
      const id = game.room?.place.owner?.id
      if (id) attempt(() => api().agents.openFolder({ id }), () => {})
    } else if (group) {
      state.draft = null
      team.show(group)
    } else if (edit !== undefined) team.edit(edit)
    else if (scrap) team.remove(channels.find((c) => c.id === scrap)!)
    else if (ring) team.call(ring)
    else if (agent) {
      state.born = null
      agents.show(agent)
    } else if (shape !== undefined) agents.edit(shape)
    else if (fire) agents.remove(residents.find((r) => r.id === fire)!)
    else if (pair) chat.peek(pair)
    else if (talk) chat.chat(residents.find((r) => r.id === talk)!)
    else if (born && hat) agents.wear(hat as AgentKind)
    else if (draft && member) team.toggleMember(member)
    else if (draft && lead) team.setLead(lead)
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
    } else if (into) enter(into)
    else if (tone && !own) {
      mine.color = tone
      apply()
      openThing('settings')
    } else if (remove) house.removeTask(Number(remove))
    else if (done) {
      const item = mine.tasks[Number(done)]
      item[1] = !item[1]
      hit.setAttribute('aria-checked', String(item[1]))
      save()
    } else if (tone) {
      const fields = () => [...panel.querySelectorAll<HTMLInputElement>('.stack .field')]
      const typed = fields().map((f) => f.value)
      change((look) => { look.color = tone })
      fields().forEach((f, i) => (f.value = typed[i]))
    } else if (task) {
      const [id, i] = task.split(':')
      const item = profileOf(residents.find((a) => a.id === id)!).tasks[Number(i)]
      item[1] = !item[1]
      hit.setAttribute('aria-checked', String(item[1]))
      save()
    } else if (rule && own) {
      own.switches[Number(rule)][1] = !own.switches[Number(rule)][1]
      save()
    }
  })

  document.addEventListener('input', (e) => {
    const field = e.target as HTMLInputElement
    field.setCustomValidity('')
    const writing = field.closest<HTMLElement>('.write')
    if (writing) return chat.typed(writing, field.value)
    if (state.draft && field.id === 'seek') return team.search(field.value)
    if (field.id === 'maker') return library.sift({ who: field.value })
    if (field.id === 'folder') return library.sift({ folder: field.value })
    if (field.id !== 'search') return
    if (state.showing === 'files') library.sift({ word: field.value })
    else if (state.showing === 'agents') agents.search(field.value)
    else if (state.showing.startsWith('memory ')) shelf.searchMemory(field.value)
    else house.search(field.value)
  })

  document.addEventListener('change', (e) => {
    const field = e.target as HTMLSelectElement
    if (!field.dataset.mind) return
    const agent = state.born ?? residents.find((r) => r.id === game.room?.place.owner?.id)
    mind.change(field, agent?.mind ?? null, (next) => {
      agent!.mind = next
      if (!state.born) save()
    })
  })

  document.addEventListener('submit', (e) => {
    e.preventDefault()
    const form = e.target as HTMLElement
    if (form.dataset.form === 'chat') return chat.post(form)
    if (shelf.submit(form)) return
    const input = form.querySelector('input')!
    if (form.dataset.form === 'key') return input.value.trim() ? mind.setKey(form.dataset.provider!, input.value.trim()) : input.focus()
    const text = input.value.trim()
    if (form.dataset.form === 'task') return house.addTask(text)
    if (form.dataset.form === 'folder') return library.label(Number(form.dataset.id), text)
    if (form.dataset.form === 'name' || form.dataset.form === 'agent') {
      const area = form.querySelector('textarea')!
      const self = state.born?.id ?? game.room?.place.owner?.id
      const wrong = (field: HTMLInputElement | HTMLTextAreaElement, why: string) => {
        field.setCustomValidity(why)
        field.reportValidity()
      }
      if (!text || nameTaken(text, self)) return wrong(input, text ? 'Another agent has this name.' : 'Write a name.')
      if (!area.value.trim()) return wrong(area, 'Write what this agent should do.')
      if (state.born) return agents.settle(text, area.value.trim())
      change((look) => Object.assign(look, { name: text, instructions: area.value.trim() }))
      return tell('Saved.')
    }
    if (!text) return
    if (form.dataset.form === 'draft' && state.draft) team.settle(text)
  })

  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.isComposing) return
    if (!panel.hidden) close()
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
  /** The town and the open chat show what the agents do. */
  const ears: Ears = {
    agent: (id, event) => {
      const live = liveOf(id)
      const where = live?.task?.where
      game.setJob(id, jobs[live?.status ?? 'idle'] ?? null, where?.kind === 'channel' ? where.id : null)
      const thing = event?.type === 'tool_use' && glows[event.name]
      if (thing) game.glow(id, thing)
      chat.hear(event)
    },
    message: (thread) => {
      if (thread.kind === 'channel') game.renote(thread.id)
      chat.added(thread)
    },
    chain: () => {
      game.recall(waitsFor)
      chat.hear()
    },
    fill: () => chat.hear(),
    walk: (walk) => game.errand(walk),
    rule: (id, before, now) => {
      // Instructions you are editing right now get the new rule too, so saving them does not lose it.
      const field = panel.querySelector<HTMLTextAreaElement>(state.born ? '#aguide' : '#guide')
      const open = state.born?.id ?? game.room?.place.owner?.id
      if (field && open === id && now.startsWith(before.trimEnd())) field.value = field.value.trimEnd() + now.slice(before.trimEnd().length)
      if (state.showing === `agent ${id}`) agents.show(id)
    },
    shelf: (id) => {
      shelf.heard(id)
      if (state.showing === `agent ${id}`) agents.show(id)
    },
    files: library.heard
  }
  void mind.refresh()
  return { ...shell, ears }
}
