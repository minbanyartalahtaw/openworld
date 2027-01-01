import { type Channel as ChannelData } from '../../../shared/town'
import type { View } from '../../../shared/agent-events'
import { linked } from '../state/mind'
import { type Resident, type Undo, channels, residents, save, saver } from '../state/town'
import { type Game, type Pick, statusText } from '../world/game'
import { seatAll } from '../world/homes'
import { now, room } from '../world/plan'
import type { Place } from '../world/village'
import { bend, button, face, find, pic, safe } from './html'

/** Pages where something is made, changed or asked. */
const forms = new Set(['shape', 'edit', 'ask', 'write', 'group'])

/** The parts every panel shares: the window, messages, going in and out, and what is being edited. */
export const makeShell = (game: Game) => {
  const [panel, talk, hud, veil, toast] = ['#panel', '#talk', '#hud', '#veil', '#toast'].map((q) => find(q))
  const [town, inside, hour] = ['.town', '.inside', '#time'].map((q) => hud.querySelector<HTMLElement>(q)!)
  let timer = 0
  let working = false
  let [due, painting] = [0, 0]
  /** Saves the open settings of an agent or channel. */
  const keeper = { save: () => {} }
  /** What the Messages view does when a page closes, opens or changes. */
  const desk: { home: () => void; turned: () => void; renew: () => void; show: (id: string) => void; leave: () => void } = { home: () => {}, turned: () => {}, renew: () => {}, show: () => {}, leave: () => {} }
  const [views, purse] = [find('#top'), find('#purse')]
  /** In the Messages view: whether a page has to cover a part of the chat, because both do not fit. */
  const over = matchMedia('(max-width: 1240px)')
  const state = {
    view: 'world' as View,
    /** The agent or channel you talked with last. */
    last: '',
    picked: null as Pick | null,
    /** Which chat is on the screen. In the Messages view a page can be open beside it. */
    chat: '',
    /** Which panel is open. */
    showing: '',
    /** The last click was outside the open page, so the next page has nothing to go back to. */
    outside: false,
    /** The open page changes together with the chat, so it stays where it is. */
    follow: false,
    /** The pages you came through to get here, with how far each was scrolled. */
    trail: [] as { page: string; top: number }[],
    /** What to do when the open question is answered with yes, and when Undo is pressed. */
    yes: null as (() => void) | null,
    back: null as Undo | null,
    /** The channel or agent that is being made or edited. */
    draft: null as ChannelData | null,
    born: null as Resident | null,
    touched: false,
    warned: false,
    /** A change in the open settings is not saved yet, and what to say about one that cannot be saved. */
    unsaved: false,
    lost: ''
  }

  const tally = () => {
    find('#total').textContent = `${residents.length + 1} ${residents.length ? 'houses' : 'house'}`
    const off = linked() === 'no'
    const welcome = find('#welcome')
    welcome.hidden = residents.length > 0 && !off
    const [title, text, act] = !off ? ['Welcome to your town', 'Create your first agent. It moves into its own house, and you can talk with it.', button('Create New Agent', 'main', 'data-shape=""', 'agent')]
      : [residents.length ? 'No AI is connected' : 'Welcome to your town', residents.length ? 'Your agents cannot answer yet. You choose which AI they may use.' : 'First connect an AI, so your agents can answer. You choose which one.', button('Connect an AI', 'main', 'data-open="connect"')]
    welcome.innerHTML = `<h2>${title}</h2><p>${text}</p>${act}`
    find('#kinds').textContent = `${residents.length} of ${room} agents, ${channels.length} ${channels.length === 1 ? 'group' : 'groups'}`
  }
  const badge = (p: Place) => (p.owner ? face(p.owner) : pic(p.channel ? 'channel' : p.id === 'library' ? 'library' : 'house'))
  const texting = () => state.view === 'messages'
  /** The App Settings, the Shop and Your character are one large window over everything, not a page beside the chat. */
  const whole = () => ['choices', 'shop', 'character'].includes(state.showing)
  const berth = () => {
    const cross = panel.hidden || toast.hidden || (texting() && !whole()) ? null : panel.querySelector('.window > header [data-close]')
    if (cross) cross.before(toast)
    else if (toast.parentElement !== document.body) document.body.append(toast)
  }
  /** Where the chat is drawn. In town it is a page like the others. */
  const stage = () => (texting() ? talk : panel)
  /** Makes room for the page beside the chat, and shows on the chat's own button that its settings are open. */
  const mark = () => {
    const open = texting() && !panel.hidden && !whole()
    document.body.classList.toggle('paged', open)
    if (!panel.hidden) {
      const before = document.body.classList.contains('whole')
      document.body.classList.toggle('whole', whole())
      if (before && !whole()) panel.getAnimations().forEach((move) => move.finish())
    }
    talk.inert = find('#desk').inert = whole()
    if (whole()) views.inert = true
    talk.querySelector('header :is([data-agent], [data-edit])')?.setAttribute('aria-expanded', String(open && /^(agent|channel) /.test(state.showing)))
  }
  const shut = () => {
    finish()
    panel.hidden = !state.follow
    berth()
    if (state.warned) hush()
    Object.assign(state, { showing: '', trail: [], yes: null, draft: null, born: null, touched: false, warned: false })
    mark()
  }
  const hangUp = () => {
    state.chat = ''
    talk.hidden = true
    talk.innerHTML = ''
  }
  /** Closes the open page. In the Messages view the chat beside it stays; without a page the chat closes. */
  const close = () => {
    const page = !panel.hidden
    shut()
    hud.inert = views.inert = false
    if (!texting() || !page) hangUp()
    if (!texting()) return
    if (!state.chat) return desk.home()
    desk.turned()
    ;(talk.querySelector<HTMLElement>('textarea') ?? talk.querySelector<HTMLElement>('.window'))?.focus()
  }
  /** Saves what is still open in the settings of an agent or channel. */
  const keep = () => {
    clearTimeout(due)
    if (!state.unsaved) return
    state.unsaved = false
    keeper.save()
  }
  const finish = () => {
    keep()
    const { lost } = state
    state.lost = ''
    if (lost) tell(lost)
  }
  /** Something on the open page changed. Settings of an agent or channel save themselves, after a short pause while you type. */
  const touch = (on = true, typing = false) => {
    if (/^(agent|channel|look) /.test(state.showing)) {
      state.unsaved = true
      clearTimeout(due)
      due = window.setTimeout(keep, typing ? 600 : 0)
    } else Object.assign(state, { touched: on, warned: false })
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
    finish()
    const [beside, talking] = [texting(), /^chat (.+)$/.exec(key)?.[1] ?? '']
    if (talking && !talking.includes('.')) state.last = talking
    if (talking || !beside) state.chat = talking
    if (talking && beside) {
      shut()
      desk.turned()
      return '<button class="btn plain back list" data-close><span>Back</span></button>'
    }
    if (state.outside && key !== state.showing) state.trail = []
    else if (state.showing && !forms.has(state.showing)) state.trail.push({ page: state.showing, top: scroller()?.scrollTop ?? 0 })
    state.trail = state.trail.filter((step) => step.page !== key)
    if (state.warned) hush()
    Object.assign(state, { showing: key, touched: false, warned: false })
    hud.inert = true
    views.inert = !beside
    document.body.append(toast)
    desk.turned()
    return state.trail.length && !forms.has(key) ? '<button class="btn plain back" data-back><span>Back</span></button>' : ''
  }
  /** In the Messages view a page stands beside the list instead of over everything. */
  const modal = () => (texting() && !whole() ? '' : 'aria-modal="true"')
  const open = (key: string, title: string, icon: string, body: string, note = '') => {
    const [again, top] = [state.showing === key, scroller()?.scrollTop ?? 0]
    const [was, away] = [!panel.hidden, texting() && again && !panel.contains(document.activeElement)]
    const typing = again && panel.contains(document.activeElement) ? document.activeElement!.id : ''
    const back = turnTo(key)
    panel.innerHTML = `<div class="window${was && !again ? ' turn' : ''}" role="dialog" ${modal()} aria-label="${title}" tabindex="-1"><header>${back}${icon}<h2 title="${title}">${bend(title)}</h2><button class="btn stop x" aria-label="Close" data-close>✕</button></header><div class="body">${body}</div></div>`
    const notes = [note, saver.ok ? '' : 'Saving does not work right now, so changes last until you close the app.'].filter(Boolean).map((text) => `<p class="note">${text}</p>`).join('')
    const foot = panel.querySelector('.body .foot')
    if (foot) foot.insertAdjacentHTML('beforebegin', notes)
    else (panel.querySelector('.pane') ?? panel.querySelector('.body')!).insertAdjacentHTML('beforeend', notes)
    panel.hidden = false
    mark()
    berth()
    if (again) scroller()!.scrollTop = top
    if (away) return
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
    purse.hidden = town.hidden = Boolean(place) || game.designing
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
    desk.renew()
    desk.turned()
  }
  /** Redraws after the click that is going on, so its button is still there. */
  const applySoon = () => {
    clearTimeout(painting)
    painting = window.setTimeout(apply)
  }
  const stored = () => {
    save()
    void saver.flush().then(() => { if (!saver.ok) tell('This could not be saved. It lasts until you close the app.') })
  }
  /** Shows the new name of the open page. */
  const retitle = (name: string) => {
    const head = panel.querySelector<HTMLElement>('.window > header h2')!
    head.innerHTML = bend(safe(name))
    head.title = name
    panel.querySelector('.window')!.ariaLabel = name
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
  const ask = (title: string, body: string, act: string, then: () => void, icon = 'bin') => {
    open('ask', title, pic(icon), `${body}<div class="ask foot">${button('Cancel', 'plain', 'data-back')}${button(act, 'stop', 'data-yes')}</div>`, '')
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

  return { game, panel, talk, toast, stage, mark, whole, over, hud, state, desk, modal, hangUp, tally, badge, close, touch, keep, keeper, applySoon, stored, retitle, leaveOpen, status, stir, hold, open, turnTo, berth, scroller, enter, leave, frame, apply, tell, hush, ask, attempt, warn }
}
export type Shell = ReturnType<typeof makeShell>
