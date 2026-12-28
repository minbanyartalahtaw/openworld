import { type Channel as ChannelData } from '../../../shared/town'
import { type Resident, type Undo, channels, residents, save, saver } from '../state/town'
import type { Game, Pick } from '../world/game'
import { seatAll } from '../world/homes'
import { now, room } from '../world/plan'
import type { Place } from '../world/village'
import { button, face, find, pic, safe } from './html'

/** Pages where something is made, changed or asked. */
const forms = new Set(['shape', 'edit', 'ask', 'write'])

/** The parts every panel shares: the window, messages, going in and out, and what is being edited. */
export const makeShell = (game: Game) => {
  const [panel, hud, veil, toast] = ['#panel', '#hud', '#veil', '#toast'].map((q) => find(q))
  const [town, inside, hour] = ['.town', '.inside', '#time'].map((q) => hud.querySelector<HTMLElement>(q)!)
  let timer = 0
  let working = false
  const state = {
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
    born: null as Resident | null
  }

  const tally = () => {
    find('#total').textContent = `${residents.length + 1} ${residents.length ? 'houses' : 'house'}`
    find('#counts').hidden = !residents.length
    find('#demo').textContent = residents.length ? 'Click an agent and press Talk to give it something to do.' : 'Only you live here. Open Agents to create your first one.'
    find('#kinds').textContent = `${residents.length} of ${room} agents, ${channels.length} ${channels.length === 1 ? 'channel' : 'channels'}`
  }
  const badge = (p: Place) => (p.owner ? face(p.owner) : pic(p.channel ? 'chat' : p.id === 'library' ? 'library' : 'house'))
  const close = () => {
    panel.hidden = true
    Object.assign(state, { showing: '', trail: [], yes: null, draft: null, born: null })
  }
  /** The part of a page that scrolls: a long list, or else the whole page. */
  const scroller = () => panel.querySelector('.places') ?? panel.querySelector('.body')
  /**
   * Makes `key` the open page and gives its Back button, which leads to the page before it. Every page is on
   * the trail once. Forms have their own Cancel, and are never a place to go back to.
   */
  const turnTo = (key: string) => {
    if (state.showing && !forms.has(state.showing)) state.trail.push({ page: state.showing, top: scroller()?.scrollTop ?? 0 })
    state.trail = state.trail.filter((step) => step.page !== key)
    state.showing = key
    return state.trail.length && !forms.has(key) ? '<button class="btn plain back" data-back><span>Back</span></button>' : ''
  }
  const open = (key: string, title: string, icon: string, body: string, note = saver.ok ? 'Saved on this computer.' : 'Saving does not work right now, so changes last until you close the app.') => {
    const [again, top] = [state.showing === key, panel.querySelector('.body')?.scrollTop ?? 0]
    const back = turnTo(key)
    panel.innerHTML = `<div class="window" role="dialog" aria-label="${title}"><header>${back}${icon}<h2>${title}</h2><button class="btn stop x" aria-label="Close" data-close>✕</button></header><div class="body">${body}${note && `<p class="note">${note}</p>`}</div></div>`
    panel.hidden = false
    if (again) panel.querySelector('.body')!.scrollTop = top
    else panel.querySelector<HTMLElement>('[data-close]')!.focus()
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
    if (place) inside.querySelector('.badge')!.innerHTML = `${badge(place)}<div><b>${safe(place.name)}</b><span>${safe(place.about)}</span></div>`
  }

  /** Call after agents or channels changed: gives them a place, redraws the town and saves. */
  const apply = () => {
    if (!game.designing) seatAll(now.plan)
    game.repaint()
    save()
    frame()
    tally()
  }
  const tell = (text: string, undo: Undo | null = null) => {
    clearTimeout(timer)
    state.back = undo
    toast.innerHTML = `<p>${safe(text)}</p>${undo ? button('Undo', 'main', 'data-undo') : ''}<button class="btn plain x" aria-label="Close message" data-hush>✕</button>`
    toast.hidden = false
    timer = window.setTimeout(hush, undo ? 15000 : 6000)
  }
  const hush = () => {
    toast.hidden = true
    state.back = null
  }
  const ask = (title: string, body: string, act: string, then: () => void) => {
    open('ask', title, pic('bin'), `${body}<div class="ask">${button('Cancel', 'plain', 'data-back')}${button(act, 'stop', 'data-yes')}</div>`, '')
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

  return { game, panel, hud, state, tally, badge, close, open, turnTo, scroller, enter, leave, frame, apply, tell, hush, ask, attempt, warn }
}
export type Shell = ReturnType<typeof makeShell>
