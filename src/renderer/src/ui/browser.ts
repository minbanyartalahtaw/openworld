import type { Browsing, Move, Place, Tab } from '../../../shared/browser'
import { siteOf } from '../../../shared/browser'
import { browsingOf, hearBrowsing, isBlank, sizeText, tabOf } from '../state/browser'
import { liveOf } from '../state/live'
import { api } from '../state/store'
import { type Resident, residents } from '../state/town'
import { button, find, safe } from './html'
import type { Shell } from './shell'

const most = 8
const globeIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.6" fill="#4bb4ff"/><path d="M2.5 7.5Q5.5 2.3 11 1.9q1.6 2.1-.4 3.5-.4 1.7-2.5 2.2.6 1.9-1.3 2.7Q4 10.5 1.7 10zM14.5 9.5q2.8-2 7.6-.6 1 3.4-.7 6.7-1.7 3.2-4.3 4.5-1.7-1.7-1.2-4.3-2.7-2.7-1.4-6.3zM5 14.5q3-.8 4.6 1.2.6 2.7-1.3 5.6Q4.5 19.5 2.9 16z" fill="#7ccb3a"/><g fill="none" stroke="#fff" stroke-width="1.2"><ellipse cx="12" cy="12" rx="4.7" ry="10.6"/><path d="M1.5 12h21M3 6.9h18M3 17.1h18"/></g><circle cx="12" cy="12" r="10.6" fill="none" stroke="#3a2114" stroke-width="1.8"/></svg>`
const line = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`
const signs = {
  back: line('M14.5 5L7.5 12l7 7'), forward: line('M9.5 5l7 7-7 7'), reload: line('M19 12a7 7 0 1 1-2.2-5.1M19 3.500v4.500h-4.5'), stop: line('M6.5 6.500l11 11M17.5 6.500l-11 11'),
  plus: line('M12 5v14M5 12h14'), small: line('M19.5 10H14V4.500M4.5 14H10v5.5')
}
const key = (verb: string, about: string, sign: string, more = '') => `<button type="button" class="key" data-web="${verb}" aria-label="${about}" title="${about}" ${more}>${sign}</button>`

export const browserButton = (agent: Resident) => `<button class="btn plain pc" data-web="switch" aria-label="Browser of ${safe(agent.name)}" title="Browser" aria-expanded="false">${globeIcon}</button>`

/** The computer beside the chat: a column with a picture of every tab. In full size main draws the page itself, exactly over the glass. */
export const makeBrowser = ({ state, stage, panel, toast, berth, tell, attempt, ask, stored, close: closePage, leaveOpen }: Shell, cards: (agent: Resident) => string) => {
  const box = find<HTMLDialogElement>('#screen')
  const opened = new Set<string>()
  const drawn = new Map<string, string>()
  let [on, full, sent, covered] = ['', false, '', false]
  /** The last picture of every tab, and what the tab said when it was taken. */
  const shots = new Map<number, { image: string; of: string }>()
  let taking = false
  /** An agent whose browser is open in full size although its chat is not on the screen. */
  let guest = ''
  box.innerHTML = '<div class="tabs"></div><form class="urls" data-form="visit"></form><div class="glass"></div><div class="band"></div><div class="chin"></div>'
  const part = (name: string) => box.querySelector<HTMLElement>(`.${name}`)!
  const glass = part('glass')
  const agentOf = (id: string) => residents.find((one) => one.id === id)
  const oops = (error: unknown) => {
    console.error('The browser did not do that', error)
    tell('That did not work. Please try again.')
  }

  const fits = () => innerWidth - (state.view === 'messages' ? (document.body.classList.contains('folded') ? 104 : 350) : 0) >= 880
  const current = () => {
    const { chat } = state
    if (guest) return full && agentOf(guest) ? guest : ''
    if (!opened.has(chat) || !agentOf(chat) || (!full && !fits())) return ''
    return (state.view === 'messages' ? panel.hidden : state.showing === `chat ${chat}`) ? chat : ''
  }

  const put = (name: string, html: string) => {
    if (drawn.get(name) === html) return
    drawn.set(name, html)
    const place = part(name)
    const { web, n } = place.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset : {}
    place.innerHTML = html
    if (web) place.querySelector<HTMLElement>(`[data-web="${web}"]${n ? `[data-n="${n}"]` : ''}`)?.focus()
  }
  const tabs = ({ tabs: all, at }: Browsing) => all.map((tab) => {
    const name = safe(tab.title || siteOf(tab.url) || 'New tab')
    return `<div class="tab${tab.id === at ? ' here' : ''}${tab.loading ? ' busy' : ''}"><button type="button" data-web="tab" data-n="${tab.id}" title="${name}" aria-pressed="${tab.id === at}">${name}</button><button type="button" data-web="shut" data-n="${tab.id}" aria-label="Close ${name}">✕</button></div>`
  }).join('')
  const card = (tab: Tab, at: number | null) => {
    const site = siteOf(tab.url)
    const name = safe(tab.title || site || 'New tab')
    const view = tab.trouble ? '<em>This page did not open</em>' : isBlank(tab.url) ? globeIcon : `<img alt="" data-shot="${tab.id}" hidden>`
    return `<li class="sill${tab.id === at ? ' here' : ''}${tab.loading ? ' busy' : ''}"><button type="button" data-web="tab" data-n="${tab.id}" title="Open in full size" aria-label="Open ${name} in full size"><span class="view">${view}</span><b>${name}</b><small>${tab.loading ? 'Opening…' : safe(site) || 'Nothing open yet'}</small></button><button type="button" class="key" data-web="shut" data-n="${tab.id}" aria-label="Close ${name}" title="Close tab">✕</button></li>`
  }
  const column = (agent: Resident, now: Browsing) => (agent.browser && now.tabs.length ? `<ul class="sills">${now.tabs.map((tab) => card(tab, now.at)).join('')}</ul>` : inside(agent, now))
  const hang = () => box.querySelectorAll<HTMLImageElement>('[data-shot]').forEach((img) => {
    const image = shots.get(Number(img.dataset['shot']))?.image
    if (!image || img.src === image) return
    img.src = image
    img.hidden = false
  })
  /** Takes new pictures, one after the other: of the tab in use every time, of the others only after they changed. */
  const snap = async () => {
    if (taking) return
    taking = true
    try {
      for (const { id } of browsingOf(on).tabs) {
        if (!on || full || document.hidden || !agentOf(on)?.browser) break
        const { agent, at, tabs: all } = browsingOf(on)
        const tab = all.find((one) => one.id === id)
        if (!tab || tab.trouble || isBlank(tab.url)) continue
        const of = `${tab.url} ${tab.title} ${tab.loading}`
        if (id !== at && shots.get(id)?.of === of) continue
        const image = await api().browser.picture({ agent, id })
        if (!image) continue
        shots.set(id, { image, of })
        hang()
      }
    } catch (error) {
      console.error('No picture of a tab', error)
    } finally {
      taking = false
    }
  }
  const inside = (agent: Resident, now: Browsing) => {
    const who = safe(agent.name)
    if (!agent.browser) return `<div class="idle">${globeIcon}<h3>The browser is off</h3><p>When it is on, ${who} can open websites. It has its own sign-ins, never the ones of your own browser.</p>${button('Turn on', 'go', 'data-web="on"')}</div>`
    const tab = tabOf(now)
    if (tab?.trouble) return `<div class="idle"><h3>This page did not open</h3><p>${safe(tab.trouble)}</p>${button('Try again', 'info', 'data-web="reload"')}</div>`
    if (!tab || isBlank(tab.url)) return `<div class="idle">${globeIcon}<h3>${tab ? 'New tab' : 'No page is open'}</h3><p>${full ? 'Type an address or some words above.' : `Open a page yourself, or ask ${who} to look something up.`}</p>${full ? '' : button('New tab', 'go', 'data-web="new"')}</div>`
    return '<div class="idle"><p>Opening…</p></div>'
  }
  const chin = (agent: Resident, now: Browsing) => {
    const who = safe(agent.name)
    const live = liveOf(agent.id)
    const busy = Boolean(live && ['queued', 'thinking', 'tool', 'needs_user'].includes(live.status))
    const [mood, words, acts] = !agent.browser ? ['off', 'Off', '']
      : now.hand === 'user' ? ['you', `You are using it. ${who} waits.`, button('Give back', 'go', 'data-web="give"')]
        : busy ? ['busy', `${who} is working`, `${button('Stop', 'stop', `data-halt="${agent.id}"`)}${button('Take over', 'info', 'data-web="take"')}`] : ['', 'Ready', '']
    return `<p data-mood="${mood}"><i></i>${words}</p>${acts}`
  }

  const draw = () => {
    const agent = agentOf(on)
    if (!agent) return
    const now = browsingOf(on)
    const tab = tabOf(now)
    const plus = agent.browser ? key('new', now.tabs.length < most ? 'New tab' : 'Close a tab first', signs.plus, now.tabs.length < most ? '' : 'disabled') : ''
    put('tabs', full ? `<div class="strip">${tabs(now)}${plus}</div>${fits() ? key('small', 'Make small', signs.small) : ''}<button type="button" class="key off" data-web="close" aria-label="Close the browser" title="Close">✕</button>`
      : `${globeIcon}<h2>Browser</h2>${plus}<button type="button" class="btn stop x" data-web="close" aria-label="Close the browser" title="Close">✕</button>`)
    part('urls').hidden = !full || !agent.browser
    if (!drawn.has('urls')) {
      put('urls', `<span class="ways"></span><label class="address"><em hidden>Not secure</em><input class="field" aria-label="Address" placeholder="Address or search words" spellcheck="false" autocomplete="off"></label>${button('Go', 'go')}`)
    }
    const ways = `${key('back', 'Back', signs.back, now.back ? '' : 'disabled')}${key('forward', 'Forward', signs.forward, now.forward ? '' : 'disabled')}${tab?.loading ? key('stop', 'Stop loading', signs.stop) : key('reload', 'Load again', signs.reload, tab ? '' : 'disabled')}`
    put('ways', ways)
    const input = box.querySelector<HTMLInputElement>('.address input')!
    const url = tab && !isBlank(tab.url) ? tab.url : ''
    if (input !== document.activeElement || input.dataset['tab'] !== String(now.at)) input.value = url
    input.dataset['tab'] = String(now.at)
    box.querySelector<HTMLElement>('.address em')!.hidden = !tab || !url || tab.safe
    if (!covered) put('glass', full ? inside(agent, now) : column(agent, now))
    hang()
    const files = now.offers.map(({ id, name, size, site }) => `<div class="card"><p><b>Save ${safe(name)}?</b> ${[safe(site), sizeText(size)].filter(Boolean).join(', ')}. It goes into the folder of ${safe(agent.name)} and is not opened.</p><div class="ask">${button('No', 'stop', `data-web="refuse" data-n="${id}"`)}${button('Save', 'go', `data-web="save" data-n="${id}"`)}</div></div>`).join('')
    put('band', files + (full ? cards(agent) : ''))
    put('chin', chin(agent, now))
  }

  const light = () => {
    const pc = stage().querySelector<HTMLElement>('.pc')
    if (!pc) return
    pc.setAttribute('aria-expanded', String(Boolean(on)))
    pc.classList.toggle('lit', Boolean(browsingOf(state.chat).tabs.length))
  }

  const send = (place: Place | null) => {
    const text = JSON.stringify(place)
    if (text === sent) return
    sent = text
    api().browser.place(place).catch((error: unknown) => console.error('The page could not be placed', error))
  }
  const free = ({ left, top, width, height }: DOMRect) => [0.02, 0.25, 0.5, 0.75, 0.98].every((x) => [0.02, 0.25, 0.5, 0.75, 0.98].every((y) => glass.contains(document.elementFromPoint(left + width * x, top + height * y))))
  const lay = () => {
    const tab = tabOf(browsingOf(on))
    if (!on || !full || !agentOf(on)?.browser || !tab || tab.trouble || isBlank(tab.url)) {
      covered = false
      return send(null)
    }
    const rect = glass.getBoundingClientRect()
    if (free(rect)) {
      covered = false
      const [x, y] = [Math.round(rect.left), Math.round(rect.top)]
      return send({ agent: on, x, y, width: Math.round(rect.right) - x, height: Math.round(rect.bottom) - y })
    }
    if (covered) return
    covered = true
    const id = on
    api().browser.picture({ agent: id, id: tab.id }).catch(() => '').then((image) => {
      if (!covered || on !== id) return
      if (image) put('glass', `<img src="${image}" alt="">`)
      send(null)
    }).catch(oops)
  }

  const turn = () => {
    const next = current()
    if (next !== on) {
      on = next
      covered = false
      if (!on) full = false
      if (on) api().browser.state({ agent: on }).then((now) => {
        hearBrowsing(now)
        draw()
        void snap()
      }).catch(oops)
    }
    box.classList.toggle('on', Boolean(on))
    document.body.classList.toggle('screened', Boolean(on) && !full)
    if (box.open !== full) {
      if (full) box.showModal()
      else {
        box.close()
        berth()
      }
    }
    if (full && !toast.hidden && toast.parentElement !== box) box.append(toast)
    light()
    draw()
    lay()
  }
  const size = (big: boolean) => {
    full = big
    if (!full) guest = ''
    covered = false
    drawn.delete('glass')
    turn()
    void snap()
  }
  const close = () => {
    const id = on
    if (!guest) opened.delete(id)
    guest = ''
    full = false
    turn()
    if (id && browsingOf(id).hand === 'user' && !liveOf(id)?.asks.some(({ name }) => name === 'signin')) api().browser.hand({ agent: id, to: 'agent' }).catch(oops)
    stage().querySelector<HTMLElement>('.pc')?.focus()
  }
  const open = (id: string, big = false) => {
    if (!agentOf(id)) return
    if (state.view === 'messages' && !panel.hidden) {
      if (leaveOpen()) return
      closePage()
    }
    if (id === state.chat) opened.add(id)
    else guest = id
    size(big || !fits())
  }

  const visit = (text: string, fresh = false) => {
    const agent = on
    api().browser.visit({ agent, text, fresh }).then((good) => {
      if (!good) return tell('This address cannot be opened. Only websites can.')
      if (text) (document.activeElement as HTMLElement | null)?.blur()
      else box.querySelector<HTMLElement>('.address input')?.focus()
    }).catch(oops)
  }
  const press = ({ web, n }: DOMStringMap) => {
    if (!web) return false
    const id = Number(n)
    const agent = on
    const { browser } = api()
    if (web === 'switch') {
      if (on) close()
      else open(state.chat)
    } else if (web === 'open') open(n ?? '', true)
    else if (web === 'close') close()
    else if (web === 'small') size(false)
    else if (web === 'on') {
      agentOf(agent)!.browser = true
      stored()
      draw()
    } else if (web === 'tab' || web === 'shut') browser.tab({ agent, id, close: web === 'shut' }).then(() => { if (web === 'tab' && !full && on === agent) size(true) }).catch(oops)
    else if (web === 'new') {
      if (!full) size(true)
      visit('', true)
    } else if (web === 'take' || web === 'give') {
      browser.hand({ agent, to: web === 'take' ? 'user' : 'agent' }).catch(oops)
      if (web === 'take') size(true)
    } else if (web === 'save' || web === 'refuse') {
      const name = browsingOf(agent).offers.find((one) => one.id === id)?.name
      browser.download({ agent, id, yes: web === 'save' }).then(() => { if (web === 'save' && name) tell(`${name} goes into the folder of ${agentOf(agent)?.name ?? 'the agent'}.`) }).catch(oops)
    } else browser.move({ agent, how: web as Move }).catch(oops)
    return true
  }
  const wipe = (id: string) => {
    const agent = agentOf(id)
    if (!agent) return
    const who = safe(agent.name)
    ask(`Clear the browser of ${who}?`, `<p>This closes all its pages and signs it out everywhere. Saved cookies and pages go too. Files it saved stay, and your own browser is not touched.</p>`, 'Clear', () => attempt(() => api().browser.clear({ agent: id }), () => tell(`The browser of ${agent.name} is empty now.`)))
  }

  box.addEventListener('cancel', (e) => {
    e.preventDefault()
    if (fits()) size(false)
    else close()
  })
  addEventListener('resize', () => { if (on) turn() })
  setInterval(() => { if (on || opened.size || sent !== 'null') turn(); else light() }, 100)
  setInterval(() => void snap(), 1000)
  return {
    press, visit, wipe,
    hear: (now: Browsing) => {
      browsingOf(now.agent).tabs.forEach(({ id }) => { if (!now.tabs.some((tab) => tab.id === id)) shots.delete(id) })
      hearBrowsing(now)
      if (now.agent === on) turn()
    }
  }
}
