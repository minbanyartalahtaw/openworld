import { type Channel as ChannelData } from '../../../shared/town'
import type { View } from '../../../shared/agent-events'
import { linked } from '../state/mind'
import { type Resident, type Undo, channels, residents, save, saver } from '../state/town'
import { type Game, type Pick, statusText } from '../world/game'
import { seatAll } from '../world/homes'
import { now, room } from '../world/plan'
import type { Place } from '../world/village'
import { button, face, find, pic, safe } from './html'

/** Pages where something is made, changed or asked. */
const forms = new Set(['shape', 'edit', 'ask', 'write', 'group'])

/** The parts every panel shares: the window, messages, going in and out, and what is being edited. */
export const makeShell = (game: Game) => {
  const [panel, hud, veil, toast] = ['#panel', '#hud', '#veil', '#toast'].map((q) => find(q))
  const [town, inside, hour] = ['.town', '.inside', '#time'].map((q) => hud.querySelector<HTMLElement>(q)!)
  let timer = 0
  let working = false
  /** What the Messages view does when a page closes, opens or changes. */
  const desk: { home: () => void; turned: () => void; show: (id: string) => void; leave: () => void } = { home: () => {}, turned: () => {}, show: () => {}, leave: () => {} }
  const views = find('#views')
  const state = {
    view: 'world' as View,
    /** The agent or channel you talked with last. */
    last: '',
    picked: null as Pick | null,
    /** Which panel is open. */
    showing: '',
    /** The pages you came through to get here, with how far each was scrolled. */
    trail: [] as { page: string; top: number }[],
    /** What to do when the open question is answered with yes, and when Undo is pressed. */
    yes: null as (() => void) | null,
    back: null as Undo | null,
    /** The channel or agent that is being made or edited. */
    draft: null as ChannelData | null,
    born: null as Resident | null,
    touched: false,
    warned: false
  }

  const tally = () => {
    find('#total').textContent = `${residents.length + 1} ${residents.length ? 'houses' : 'house'}`
    const off = linked() === 'no'
    const welcome = find('#welcome')
    welcome.hidden = residents.length > 0 && !off
    const [title, text, act] = !off ? ['Welcome to your town', 'Create your first agent. It moves into its own house, and you can talk with it.', button('Create New Agent', 'main', 'data-shape=""', 'agent')]
      : [residents.length ? 'No AI is connected' : 'Welcome to your town', residents.length ? 'Your agents cannot answer yet. You choose which AI they may use.' : 'First connect an AI, so your agents can answer. You choose which one.', button('Connect an AI', 'main', 'data-open="connect"')]
    welcome.innerHTML = `<h2>${title}</h2><p>${text}</p>${act}`
    find('#kinds').textContent = `${residents.length} of ${room} agents, ${channels.length} ${channels.length === 1 ? 'channel' : 'channels'}`
  }
  const badge = (p: Place) => (p.owner ? face(p.owner) : pic(p.channel ? 'channel' : p.id === 'library' ? 'library' : 'house'))
  const berth = () => {
    const cross = panel.hidden || toast.hidden || state.view === 'messages' ? null : panel.querySelector('.window > header [data-close]')
    if (cross) cross.before(toast)
    else if (toast.parentElement !== document.body) document.body.append(toast)
  }
  const close = () => {
    panel.hidden = true
    berth()
    hud.inert = views.inert = false
    if (state.warned) hush()
    panel.classList.remove('touched')
    Object.assign(state, { showing: '', trail: [], yes: null, draft: null, born: null, touched: false, warned: false })
    if (state.view === 'messages') desk.home()
  }
  const touch = (on = true) => {
    Object.assign(state, { touched: on, warned: false })
    panel.classList.toggle('touched', on)
  }
  const leaveOpen = () => {
    if (!state.touched || state.warned) return false
    tell('Not saved yet. Press again to leave without saving.')
    state.warned = true
    return true
  }
  const status = (id: string) => `<span class="state" data-state="${id}" data-mood="${game.statusOf(id)}">${statusText[game.statusOf(id)]}</span>`
  const stir = () => document.querySelectorAll<HTMLElement>('[data-state]').forEach((el) => {
    const mood = game.statusOf(el.dataset.state!)
    if (el.dataset.mood === mood) return
    el.dataset.mood = mood
    el.textContent = statusText[mood]
  })
  const hold = () => {
    const frame = panel.querySelector<HTMLElement>('.window')
    if (frame && !frame.style.height) frame.style.height = `${frame.offsetHeight}px`
  }
  /** The part of a page that scrolls: a long list, or else the whole page. */
  const scroller = () => panel.querySelector('.places') ?? panel.querySelector('.pane') ?? panel.querySelector('.body')
  /**
   * Makes `key` the open page and gives its Back button, which leads to the page before it. Every page is on
   * the trail once. Forms have their own Cancel, and are never a place to go back to.
   */
  const turnTo = (key: string) => {
    if (state.showing && !forms.has(state.showing)) state.trail.push({ page: state.showing, top: scroller()?.scrollTop ?? 0 })
    state.trail = state.trail.filter((step) => step.page !== key)
    if (state.warned) hush()
    panel.classList.remove('touched')
    Object.assign(state, { showing: key, touched: false, warned: false })
    const [texting, talk] = [state.view === 'messages', /^chat ([^.]+)$/.exec(key)]
    hud.inert = true
    views.inert = !texting
    document.body.append(toast)
    if (talk) state.last = talk[1]
    if (talk && texting) state.trail = []
    desk.turned()
    if (talk && texting) return '<button class="btn plain back list" data-close><span>Back</span></button>'
    return state.trail.length && !forms.has(key) ? '<button class="btn plain back" data-back><span>Back</span></button>' : ''
  }
  /** In the Messages view a page stands beside the list instead of over everything. */
  const modal = () => (state.view === 'messages' ? '' : 'aria-modal="true"')
  const open = (key: string, title: string, icon: string, body: string, note = '') => {
    const [again, top] = [state.showing === key, scroller()?.scrollTop ?? 0]
    const typing = again && panel.contains(document.activeElement) ? document.activeElement!.id : ''
    const back = turnTo(key)
    panel.innerHTML = `<div class="window" role="dialog" ${modal()} aria-label="${title}" tabindex="-1"><header>${back}${icon}<h2>${title}</h2><button class="btn stop x" aria-label="Close" data-close>✕</button></header><div class="body">${body}</div></div>`
    const notes = [note, saver.ok ? '' : 'Saving does not work right now, so changes last until you close the app.'].filter(Boolean).map((text) => `<p class="note">${text}</p>`).join('')
    const foot = panel.querySelector('.body .foot')
    if (foot) foot.insertAdjacentHTML('beforebegin', notes)
    else (panel.querySelector('.pane') ?? panel.querySelector('.body')!).insertAdjacentHTML('beforeend', notes)
    panel.hidden = false
    berth()
    if (again) scroller()!.scrollTop = top
    ;((typing && panel.querySelector<HTMLElement>(`#${typing}`)) || panel.querySelector<HTMLElement>('.window')!).focus()
  }

  const travel = (move: () => void) => {
    veil.classList.add('on')
    setTimeout(() => {
      move()
      veil.classList.remove('on')
    }, 190)
  }
  const enter = (id: string) => {
    close()
    travel(() => {
      game.enter(id)
      frame()
    })
  }
  const leave = () => {
    if (!game.room) return
    close()
    travel(() => {
      game.leave()
      frame()
    })
  }
  const frame = () => {
    const place = game.room?.place
    town.hidden = Boolean(place) || game.designing
    inside.hidden = !place
    hour.hidden = game.designing
    if (place) inside.querySelector('.badge')!.innerHTML = `${badge(place)}<div><b>${safe(place.name)}</b><span>${place.owner ? `House ${place.number}. ${status(place.owner.id)}` : safe(place.about)}</span></div>`
  }

  /** Call after agents or channels changed: gives them a place, redraws the town and saves. */
  const apply = () => {
    if (!game.designing) seatAll(now.plan)
    game.repaint()
    save()
    frame()
    tally()
    desk.turned()
  }
  const tell = (text: string, undo: Undo | null = null) => {
    clearTimeout(timer)
    Object.assign(state, { back: undo, warned: false })
    toast.innerHTML = `<p>${safe(text)}</p>${undo ? button('Undo', 'main', 'data-undo') : ''}<button class="btn plain x" aria-label="Close message" data-hush>✕</button>`
    toast.hidden = false
    berth()
    timer = window.setTimeout(hush, undo ? 15000 : 3000 + text.length * 60)
  }
  const hush = () => {
    toast.hidden = true
    berth()
    Object.assign(state, { back: null, warned: false })
  }
  const ask = (title: string, body: string, act: string, then: () => void) => {
    open('ask', title, pic('bin'), `${body}<div class="ask foot">${button('Cancel', 'plain', 'data-back')}${button(act, 'stop', 'data-yes')}</div>`, '')
    state.yes = then
  }

  /** Waits for something main does, one thing at a time, so a second click does nothing twice. */
  const attempt = <T>(work: () => Promise<T>, then: (result: T) => void) => {
    if (working) return
    working = true
    work().finally(() => { working = false }).then(then).catch((error: unknown) => {
      console.error(error)
      tell('That did not work, and nothing was changed. Please try again.')
    })
  }
  /** Shows which files could not be read at the start. */
  const warn = (problems: string[]) => open('problems', 'Some files could not be read', pic('alert'), `<p>Everything else in your town is still here.</p><ul class="notes gap">${problems.map((p) => `<li><span>${safe(p)}</span></li>`).join('')}</ul>`, '')

  return { game, panel, hud, state, desk, modal, tally, badge, close, touch, leaveOpen, status, stir, hold, open, turnTo, berth, scroller, enter, leave, frame, apply, tell, hush, ask, attempt, warn }
}
export type Shell = ReturnType<typeof makeShell>
