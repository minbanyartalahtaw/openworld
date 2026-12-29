import type { Group, View } from '../../../shared/agent-events'
import { type Message, type Thread, gistOf, limits } from '../../../shared/town'
import { dayOf } from '../state/files'
import { groups, inGroup, moveChat, moveGroup, roomForGroup, tidyGroups } from '../state/groups'
import { type Chat, hearInbox, inbox, markSeen } from '../state/inbox'
import { liveOf, statusWords } from '../state/live'
import { brains, linked, saveSettings } from '../state/mind'
import { channels, limit, most, residents } from '../state/town'
import { bare, button, face, find, none, pic, safe } from './html'
import { makeGroups } from './groups'
import type { Shell } from './shell'

const names: Record<View, [string, string]> = { world: ['World', 'house'], messages: ['Messages', 'chat'] }

const timeOf = (at: number) => {
  const day = dayOf(at)
  return day === 'Today' ? new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : day === 'Yesterday' ? day : new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

const folder = (shut: boolean) => `<svg viewBox="0 0 28 24" aria-hidden="true"><path d="M3 19V6q0-2.5 2.5-2.5h5l3 3.5h8.5q2.5 0 2.5 2.5V19q0 2-2 2H5q-2 0-2-2z" fill="var(--main)" stroke="var(--fine)" stroke-width="2.6" stroke-linejoin="round"/>${shut ? '' : '<path d="M3.5 20.5l3.5-9h19l-3.5 9z" fill="#ffd873" stroke="var(--fine)" stroke-width="2.6" stroke-linejoin="round"/>'}</svg>`

/** The view with all chats in a list, and the switch between it and the town. */
export const makeMessages = (shell: Shell, rest: (on: boolean) => void, show: (id: string, calm?: boolean) => void) => {
  const { panel, state, desk, close, leaveOpen, hangUp, over } = shell
  const [views, box] = [find('#views'), find('#desk')]
  const narrow = matchMedia('(max-width: 820px)')
  let word = ''
  let drawn = ''
  /** What is being dragged. The list stays as it is until it is dropped. */
  let held: { chat: string } | { group: Group } | null = null

  views.innerHTML = (Object.keys(names) as View[]).map((view) => `<button data-view="${view}">${pic(names[view][1])}<span>${names[view][0]}</span>${view === 'messages' ? '<b class="news" hidden></b>' : ''}</button>`).join('')
  box.innerHTML = `<button class="btn plain x" id="tools" data-open="choices" aria-label="App Settings" title="App Settings">${pic('gear')}</button>
    <div class="knobs"><button class="btn plain x" data-knob="list"></button><button class="btn plain x" data-knob="shade"></button><button class="btn plain x" id="stall" data-open="shop" aria-label="Shop" title="Shop">${pic('shop')}</button></div>
    <section class="window inbox" aria-label="Chats"><div class="body"><div class="seek"><input class="field" id="look" aria-label="Search agents and channels" placeholder="Search"><button class="btn main" data-knob="add" popovertarget="add" aria-label="Create" title="Create">+</button></div><ul class="places"></ul></div></section>
    <div id="add" class="menu" popover role="group" aria-label="Create">${[['shape', 'agent', 'Create New Agent'], ['edit', 'channel', 'New Channel'], ['group', 'group', 'New Group']].map(([what, icon, text]) => `<button data-${what}="" popovertarget="add" popovertargetaction="hide">${pic(icon)}<span>${text}<small></small></span></button>`).join('')}</div>
    <div class="window vacant"><div class="body"></div></div>`
  const [list, vacant, shape, edit, flock, fold, shade] = ['.places', '.vacant .body', '#add [data-shape]', '#add [data-edit]', '#add [data-group]', '[data-knob=list]', '[data-knob=shade]'].map((q) => box.querySelector<HTMLButtonElement>(q)!)
  const folded = () => brains.settings.list === 'icons'
  /** Whether there is only room for the list or the chat. The list of pictures always fits beside the chat. */
  const tight = () => narrow.matches && !folded()

  const looking = (id: string) => state.chat === id && !document.hidden && !((over.matches || state.showing === 'choices') && !panel.hidden)
  const line = ({ agent, last }: Chat) => {
    const live = agent && liveOf(agent.id)
    if (live && live.status !== 'idle' && live.status !== 'done') return `<span data-live="${live.status}">${statusWords[live.status]}</span>`
    if (!last) return '<span>No messages yet</span>'
    const who = last.who === 'player' ? 'You: ' : agent ? '' : `${safe(residents.find((r) => r.id === last.who)?.name ?? last.name)}: `
    return `<span>${who}${safe(gistOf(last) || 'Stopped before it answered')}</span>`
  }
  const row = (chat: Chat) => {
    const { id, name, color, agent, last, news } = chat
    const open = state.chat === id
    return `<li class="agent" draggable="true" data-chat="${id}" style="--team:${color}"><button class="about" ${agent ? 'data-talk' : 'data-channel'}="${id}" ${open ? 'aria-current="true"' : ''} ${folded() ? `title="${safe(name)}" aria-label="${safe(name)}${news ? `, ${news} new` : ''}"` : ''}>${agent ? face(agent) : pic('channel')}<div><p><b>${safe(name)}</b>${last ? `<time>${timeOf(last.at)}</time>` : ''}</p><p>${line(chat)}${news ? `<b class="news" aria-label="${news} new">${news > 99 ? '99+' : news}</b>` : ''}</p></div></button></li>`
  }

  /** The rows, under the names of their groups once there are any. */
  const sorted = (chats: Chat[]) => {
    if (!groups().length) return chats.map(row).join('')
    const part = (group: Group | null, at: number) => {
      const own = inGroup(chats, group)
      const rows = own.map(row).join('')
      if (!group) return `<li class="pack" data-pack="-1"><h3>Unassigned</h3><ul>${rows}</ul></li>`
      const { shut } = group
      const name = safe(group.name)
      const news = own.reduce((sum, chat) => sum + chat.news, 0)
      const asks = own.some(({ agent }) => agent && liveOf(agent.id)?.status === 'needs_user')
      const here = own.some(({ id }) => id === state.chat)
      return `<li class="pack${shut ? ' shut' : ''}" data-pack="${at}"><div class="lid${shut && here ? ' here' : ''}" draggable="true"><button class="fold" data-knob="fold" data-at="${at}" aria-expanded="${!shut}" title="${name}"><b>${name}</b><span>(${own.length})</span>${shut && asks ? `<em data-live="needs_user">${statusWords.needs_user}</em>` : ''}${shut && news ? `<b class="news" aria-label="${news} new">${news > 99 ? '99+' : news}</b>` : ''}${folder(shut)}</button><button class="tune" data-group="${at}" title="Change this group" aria-label="Change the group ${name}">${pic('gear')}</button></div>${shut ? '' : `<ul>${rows || '<li class="blank">Drag a chat here.</li>'}</ul>`}</li>`
    }
    return part(null, -1) + groups().map(part).join('')
  }

  const draw = () => {
    const all = inbox()
    const news = all.reduce((sum, chat) => sum + chat.news, 0)
    const mark = views.querySelector<HTMLElement>('.news')!
    mark.hidden = !news
    mark.textContent = news > 99 ? '99+' : String(news)
    mark.ariaLabel = `${news} new`
    if (state.view !== 'messages') return
    shape.disabled = residents.length >= limit
    edit.disabled = channels.length >= most
    shape.querySelector('small')!.textContent = shape.disabled ? `The town is full: ${limits.agents} agents.` : ''
    edit.querySelector('small')!.textContent = edit.disabled ? `Full: ${most} channels.` : ''
    flock.disabled = !roomForGroup()
    flock.querySelector('small')!.textContent = flock.disabled ? 'You have as many groups as fit.' : ''
    if (held) return
    const off = linked() === 'no'
    const empty = off ? bare(pic('chat'), 'No AI is connected', 'Connect an AI first, so your agents can answer.', button('Connect an AI', 'main', 'data-open="connect"'))
      : bare(pic('agent'), 'No agents yet', 'Create your first agent, and you can talk with it here.', button('Create New Agent', 'main', 'data-shape=""'))
    if (!all.length && vacant.innerHTML !== empty) vacant.innerHTML = empty
    box.classList.toggle('empty', !all.length)
    const html = (all.length ? (word.trim() ? inbox(word).map(row).join('') : sorted(all)) : '') || (folded() ? '' : none(all.length ? 'Nothing with that name.' : 'No chats yet. Press + to start.'))
    if (html === drawn) return
    const at = document.activeElement instanceof HTMLElement && list.contains(document.activeElement) ? document.activeElement.dataset : null
    list.innerHTML = drawn = html
    const id = at?.talk ?? at?.channel
    if (id) list.querySelector<HTMLElement>(`[data-talk="${id}"], [data-channel="${id}"]`)?.focus()
    else if (at?.at) list.querySelector<HTMLElement>(`[data-at="${at.at}"]`)?.focus()
  }

  /** Opens the chat you had open, or the newest one. Without room for both, the list is enough. */
  const home = () => {
    if (tight()) return draw()
    const all = inbox()
    const id = all.some((chat) => chat.id === state.last) ? state.last : all[0]?.id
    if (id) show(id)
    else draw()
  }
  const seen = () => {
    if (state.chat && !state.chat.includes('.') && looking(state.chat)) markSeen(state.chat)
  }

  const turn = (view: View) => {
    if (view === state.view || leaveOpen()) return
    state.view = view
    const on = view === 'messages'
    document.body.classList.toggle('texting', on)
    box.hidden = !on
    dress()
    rest(on)
    close()
    paint()
    draw()
    if (brains.settings.view === view) return
    brains.settings.view = view
    keep()
  }
  const keep = () => { saveSettings(brains.settings).catch((error: unknown) => console.error('The view was not saved', error)) }
  /** Puts on the look you chose. Only the Messages view can be dark, never the town. */
  const dress = () => {
    const dark = brains.settings.shade === 'dark'
    document.documentElement.dataset.shade = dark && state.view === 'messages' ? 'dark' : 'light'
    document.body.classList.toggle('folded', folded())
    fold.innerHTML = `<svg viewBox="0 0 28 24" aria-hidden="true"><rect x="2" y="2" width="24" height="20" rx="5" fill="#fff" stroke="#3a2114" stroke-width="3"/><path d="M${folded() ? 9 : 13} 3v18" stroke="#3a2114" stroke-width="3"/><path d="${folded() ? 'M15 8l4 4-4 4' : 'M21 8l-4 4 4 4'}" fill="none" stroke="#3a2114" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    fold.title = fold.ariaLabel = folded() ? 'Show names and messages' : 'Show only icons'
    shade.innerHTML = pic(dark ? 'morning' : 'midnight')
    shade.title = shade.ariaLabel = dark ? 'Light mode' : 'Dark mode'
  }
  const press = (what: string, at = '') => {
    if (what === 'fold') {
      const group = groups()[Number(at)]
      group.shut = !group.shut
      return changed()
    }
    if (what === 'shade') brains.settings.shade = brains.settings.shade === 'dark' ? 'light' : 'dark'
    else if (what === 'list') {
      const covered = narrow.matches && folded() && Boolean(state.chat || state.showing)
      if (covered && leaveOpen()) return
      brains.settings.list = folded() ? 'full' : 'icons'
      // The pictures have no search box, so nothing may stay hidden by an old search.
      word = box.querySelector<HTMLInputElement>('#look')!.value = ''
      if (covered) {
        close()
        if (state.chat) close()
      } else if (!state.chat && panel.hidden) home()
    } else return
    dress()
    draw()
    keep()
  }
  const changed = () => {
    draw()
    keep()
  }
  const pages = makeGroups(shell, changed)

  /** The group under the mouse where the thing you drag may go. Null is the part without a group. */
  const under = (e: DragEvent): { pack: HTMLElement; to: Group | null } | null => {
    const pack = (e.target as HTMLElement).closest<HTMLElement>('[data-pack]')
    if (!held || !pack) return null
    const to = groups()[Number(pack.dataset.pack)] ?? null
    return 'group' in held && (!to || to === held.group) ? null : { pack, to }
  }
  const mark = (pack?: HTMLElement) => list.querySelectorAll('.pack').forEach((one) => one.classList.toggle('over', one === pack))
  list.addEventListener('dragstart', (e) => {
    const from = e.target as HTMLElement
    const chat = from.dataset.chat
    const group = groups()[Number(from.closest<HTMLElement>('[data-pack]')?.dataset.pack)]
    if (!groups().length || (!chat && !group)) return e.preventDefault()
    held = chat ? { chat } : { group }
    e.dataTransfer!.effectAllowed = 'move'
    e.dataTransfer!.setData('text/plain', '')
  })
  list.addEventListener('dragover', (e) => {
    const goal = under(e)
    mark(goal?.pack)
    if (goal) e.preventDefault()
  })
  list.addEventListener('dragleave', (e) => { if (!list.contains(e.relatedTarget as Node | null)) mark() })
  list.addEventListener('drop', (e) => {
    const goal = under(e)
    if (!goal || !held) return
    e.preventDefault()
    if ('chat' in held) {
      if (goal.to?.chats.includes(held.chat)) return
      moveChat(held.chat, goal.to)
    } else moveGroup(held.group, goal.to!)
    keep()
  })
  list.addEventListener('dragend', () => {
    held = null
    mark()
    draw()
  })

  const paint = () => views.querySelectorAll<HTMLElement>('button').forEach((one) => one.setAttribute('aria-pressed', String(one.dataset.view === state.view)))

  Object.assign(desk, {
    home,
    show,
    renew: () => { if (state.view === 'messages' && inbox().some((chat) => chat.id === state.chat)) show(state.chat, true) },
    leave: () => turn('world'),
    turned: () => {
      seen()
      // The page that opens is not in its place yet.
      queueMicrotask(() => {
        const { chat } = state
        if (chat && !chat.includes('.') && !inbox().some(({ id }) => id === chat)) {
          if (state.view !== 'messages') return close()
          hangUp()
          return home()
        }
        draw()
        if (state.view === 'messages') list.querySelector('[aria-current]')?.closest('li')?.scrollIntoView({ block: 'nearest' })
      })
    }
  })
  narrow.addEventListener('change', () => { if (state.view === 'messages' && !state.chat && panel.hidden) home() })
  document.addEventListener('visibilitychange', () => {
    seen()
    draw()
  })
  tidyGroups(inbox().map(({ id }) => id))
  paint()
  dress()

  return {
    draw,
    show,
    groups: pages,
    press,
    turn,
    heard: (thread: Thread, message: Message) => {
      hearInbox(thread, message, looking(thread.id))
      draw()
    },
    search: (text: string) => {
      word = text
      draw()
    },
    /** Whether only the chat is open, so there is nothing to close. */
    resting: () => state.view === 'messages' && !tight() && !state.showing
  }
}
