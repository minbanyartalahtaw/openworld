import type { AgentEvent, Doing, Live } from '../../../shared/agent-events'
import { type Message, type Thread, limits } from '../../../shared/town'
import { chatOf, readChat, readOlder, say } from '../state/chats'
import { dayOf } from '../state/files'
import { emptied, isBusy, liveOf, nowIn, readFill, statusOf, usedOf } from '../state/live'
import { describe } from '../state/mind'
import { clockOf } from '../state/records'
import { api } from '../state/store'
import { type Resident, channels, nameOf, residents } from '../state/town'
import { button, face, pic, safe } from './html'
import type { Shell } from './shell'

const doing: Record<Doing, (label: string) => string> = {
  read: (f) => `Reading ${f}`, write: (f) => `Writing ${f}`, edit: (f) => `Changing ${f}`,
  search: (f) => (f ? `Searching in ${f}` : 'Searching its files'), list: (f) => (f ? `Looking into ${f}` : 'Looking at its files'), message: (f) => `Writing to ${f}`,
  recall: () => 'Looking through its memories', remember: () => 'Remembering', change: () => 'Changing a memory', forget: () => 'Forgetting something',
  rule: () => 'Changing its instructions', skill: (f) => `Using the skill ${f}`, learn: (f) => `Writing the skill ${f}`, file: (f) => (f ? `Filing it in ${f}` : 'Tidying up the Library')
}
/** What an agent asks for, after its name. The text it wants to write stands below. */
const wishes: Record<Exclude<Doing, 'read' | 'search' | 'list' | 'recall' | 'skill' | 'file'>, (label: string) => string> = {
  write: (f) => `wants to replace ${f}.`, edit: (f) => `wants to change ${f}.`, message: (f) => `wants to write to ${f}:`,
  remember: () => 'wants to remember this:', change: () => 'wants to change a memory to this:', forget: () => 'wants to forget this:',
  rule: () => 'wants to add this to its instructions:', learn: (f) => `wants to save the skill ${f}:`
}
/** Several names in a sentence. */
const all = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? '')

const starters = { agent: ['What can you help me with?', 'What do you need from me to start?'], channel: ['Introduce yourselves, please.', 'Help me plan something together.'] }

/** What the chat needs from the window around it. */
type Around = Omit<Shell, 'game'>

/** The chat window. Agents and channels use the same one. */
export const makeChat = ({ panel, state, turnTo, berth, tell, attempt, ask }: Around) => {
  /** Text that was typed but not sent, by chat. */
  const unsent = new Map<string, string>()
  /** True while the key that opened the chat is still down, so it types nothing. */
  let held = false
  let turning = false
  let drawn = ''
  let beat = 0

  const hello = (key: string) => {
    const [agent, channel] = [residents.find((r) => r.id === key), channels.find((c) => c.id === key)]
    if (!agent && !channel) return '<li class="quiet">No messages yet.</li>'
    const empty = channel && !channel.members.length
    const text = agent?.instructions ?? (empty ? 'Nobody is in this channel yet. Add agents, and they can answer.' : channel!.about || 'Write to all of them at once.')
    return `<li class="fresh">${agent ? face(agent) : pic('chat')}<h3>${safe((agent ?? channel)!.name)}</h3><p>${safe(text)}</p><div class="ask">${empty ? button('Add agents', 'main', `data-edit="${key}"`) : starters[agent ? 'agent' : 'channel'].map((one) => `<button class="chip" data-starter="${one}">${one}</button>`).join('')}</div></li>`
  }
  const bubbles = (key: string) => {
    const chat = chatOf(key)
    if (!chat) return '<li class="quiet">Opening the chat…</li>'
    if (!chat.lines.length) return hello(key)
    return `${chat.more ? `<li class="older">${button('Show older messages', 'plain', 'data-older')}</li>` : ''}${chat.lines.map(bubble).join('')}`
  }
  const bubble = (t: Message, i: number, lines: Message[]) => {
    const fresh = !lines[i - 1] || dayOf(lines[i - 1].at) !== dayOf(t.at)
    return `${fresh ? `<li class="day"><span>${dayOf(t.at)}</span></li>` : ''}${words(t, fresh ? undefined : lines[i - 1])}`
  }
  const words = (t: Message, before: Message | undefined) => {
    if (t.who === 'note') return `<li class="aside"><span>${safe(t.text)}</span></li>`
    const who = residents.find((r) => r.id === t.who)
    const more = before?.who === t.who && before.name === t.name && before.to === t.to
    const when = `title="${clockOf(t.at)}"`
    const to = t.to ? ` to ${safe(nameOf(t.to) ?? 'an agent')}` : ''
    const cut = t.stopped ? `<em>${t.text ? 'Stopped here' : 'Stopped before it answered'}</em>` : ''
    const text = `${t.text ? `<p>${safe(t.text)}</p>` : ''}${cut}`
    if (t.who === 'player') return `<li class="msg me${more ? ' more' : ''}" ${when}>${text}</li>`
    return `<li class="msg${more ? ' more' : ''}" ${when} style="--team:${who?.color ?? '#d9c7a4'}">${more ? '' : who ? face(who) : pic('group')}<div>${more ? '' : `<b>${safe(who?.name ?? t.name)}${to}</b>`}${text}</div></li>`
  }

  const askCards = (agent: Resident, live: Live) => {
    const who = safe(agent.name)
    const wish = (name: Doing, label: string) => (name in wishes ? wishes[name as keyof typeof wishes](label) : 'asks you for something.')
    return live.asks.map((a) => `<div class="card"><p><b>${who} ${safe(wish(a.name, a.label))}</b>${a.name === 'write' || a.name === 'edit' ? ` ${who} did not make this file.` : ''}</p>${a.text === undefined ? '' : `<div class="wanted" tabindex="0">${safe(a.text)}</div>`}${a.why ? `<p class="why">${safe(a.why)}</p>` : ''}<div class="ask">${button('Deny', 'stop', `data-deny="${a.request}"`)}${button('Allow once', 'go', `data-allow="${a.request}"`)}</div></div>`).join('')
  }
  const act = (live: Live) => (live.status === 'tool' && live.tool ? safe(doing[live.tool.name](live.tool.label)) : '')
  const doingLine = (text: string) => `<span class="doing"><i></i>${text}</span>`
  /** An agent that writes in this chat right now. */
  const present = (key: string, agent: Resident, live: Live) => {
    const who = safe(agent.name)
    const error = live.error && `<div class="card bad"><p>${safe(live.error.text)}</p><div class="ask">${['signin', 'model', 'billing'].includes(live.error.trouble) ? button('Settings', 'info', `data-settings="${live.error.trouble === 'model' ? 'agents' : 'ai'}"`) : ''}${button('Try again', 'go', `data-again="${key}"`)}</div></div>`
    const now = live.status === 'queued' ? 'Waiting until another agent is done' : live.status === 'tool' ? act(live) : live.status === 'thinking' && !live.text ? 'Thinking' : ''
    return `<li class="msg" style="--team:${agent.color}">${face(agent)}<div><b>${who}</b>${live.text ? `<p class="typing" data-who="${agent.id}"></p>` : ''}${now ? doingLine(now) : ''}${askCards(agent, live)}${error || ''}</div></li>`
  }
  /** An agent that is busy somewhere else, but because of this chat, or although you wait for it here. */
  const elsewhere = (key: string, agent: Resident, live: Live) => {
    if (live.status === 'error') return ''
    const { root, from } = live.task!
    const own = root.id === key ? act(live) || (live.status === 'queued' ? 'Waiting for its turn' : 'Working on it')
      : `Busy ${root.kind === 'channel' ? `in ${safe(channels.find((c) => c.id === root.id)?.name ?? 'a channel')}` : `with something for ${safe(nameOf(from) ?? 'another agent')}`}`
    return `<li class="msg" style="--team:${agent.color}">${face(agent)}<div><b>${safe(agent.name)}</b>${doingLine(own)}${askCards(agent, live)}</div></li>`
  }
  /** What is going on right now, under the saved messages. */
  const current = (key: string) => {
    const { here, away, waiting } = nowIn(key)
    const known = (list: [string, Live][]) => list.flatMap(([id, live]): [Resident, Live][] => residents.filter((r) => r.id === id).map((r) => [r, live]))
    const idle = waiting.filter((w) => !here.some(([id]) => id === w.who))
    return known(here).map(([agent, live]) => present(key, agent, live)).join('') + known(away).map(([agent, live]) => elsewhere(key, agent, live)).join('')
      + idle.map(({ who, on }) => `<li class="aside"><span>${safe(nameOf(who) ?? 'An agent')} is waiting for ${safe(all(on.map((id) => nameOf(id) ?? 'an agent')))}</span></li>`).join('')
  }
  const showing = (key: string) => state.showing === `chat ${key}`
  /** Draws the messages again, if this chat is still open. */
  const redraw = (key: string) => {
    const lines = showing(key) && panel.querySelector('.said')
    if (lines) lines.innerHTML = bubbles(key)
  }
  /** Draws what the agent is doing. The text grows in place, so a part of it can stay selected. */
  const pulse = (key: string) => {
    const box = showing(key) && panel.querySelector<HTMLElement>('.now')
    if (!box) return
    const status = panel.querySelector<HTMLElement>('[data-live]')
    if (status && status.textContent !== statusOf(key)) status.textContent = statusOf(key)
    if (status) status.dataset.live = liveOf(key)?.status ?? 'idle'
    const html = current(key)
    if (html !== drawn || !box.childElementCount !== !html) box.innerHTML = drawn = html
    for (const typing of box.querySelectorAll<HTMLElement>('.typing')) {
      const text = nowIn(key).here.find(([id]) => id === typing.dataset.who)?.[1].text ?? ''
      const node = typing.firstChild ?? typing.appendChild(document.createTextNode(''))
      const old = node.nodeValue ?? ''
      if (text.startsWith(old)) (node as Text).appendData(text.slice(old.length))
      else node.nodeValue = text
    }
    const used = usedOf(key)
    const fill = panel.querySelector<HTMLElement>('[data-fill]')
    if (fill) {
      fill.hidden = used === null
      const text = `Current context window is ${used}%. It will auto compact for you.`
      if (used !== null && fill.ariaLabel !== text) {
        fill.ariaLabel = fill.firstElementChild!.textContent = text
        fill.style.setProperty('--used', `${used}%`)
        fill.dataset.fill = used >= 90 ? 'full' : used >= 70 ? 'high' : ''
      }
    }
    const hint = panel.querySelector('#hint')
    if (!hint) return
    const busy = isBusy(key)
    panel.querySelector<HTMLElement>('[data-halt]')!.hidden = !busy
    const text = busy ? 'What you write now is answered next. Stop ends everything that was started here.' : hintOf(key)
    if (hint.textContent !== text) hint.textContent = text
  }
  const hintOf = (key: string) => {
    const channel = channels.find((c) => c.id === key)
    if (channel && !channel.members.length) return 'Nobody is in this channel yet. Add agents in Settings, and they can answer.'
    return `Enter sends. Shift + Enter starts a new line.${channel ? ` ${nameOf(channel.lead) ?? 'The lead'} answers, and asks the others when that helps.` : ''}`
  }
  const shown = () => (state.showing.startsWith('chat ') ? state.showing.slice(5) : null)
  /** An agent did something. It can matter for any chat, so the open one is drawn again. */
  const hear = (event?: AgentEvent) => {
    const key = shown()
    if (!key) return
    cancelAnimationFrame(beat)
    if (event?.type === 'text_delta') beat = requestAnimationFrame(() => pulse(key))
    else pulse(key)
  }
  const added = ({ id }: Thread) => redraw(id)

  const failed = (text: string) => (error: unknown) => {
    console.error(error)
    tell(text)
  }
  /** Reads one page further back. */
  const older = () => {
    const key = shown()
    if (!key || turning || !chatOf(key)?.more) return
    turning = true
    readOlder(key).then(() => redraw(key)).catch(failed('Older messages could not be read.')).finally(() => { turning = false })
  }
  /** `closed` shows a chat that you can only read. */
  const talkbox = (key: string, title: string, icon: string, under: string, tools: string, details: string, closed = false) => {
    const text = unsent.get(key) ?? ''
    const back = turnTo(`chat ${key}`)
    panel.innerHTML = `<div class="window talkbox" role="dialog" aria-modal="true" aria-label="${title}" tabindex="-1"><header>${back}${icon}<div><h2>${title}</h2><span>${under}</span></div>${tools}<button class="btn stop x" aria-label="Close" data-close>✕</button></header>
      <div class="room">${details && `<div class="extra" id="extra" hidden>${details}</div>`}<div class="lines" tabindex="0" role="log" aria-label="Messages"><div><ul class="said">${bubbles(key)}</ul><ul class="now" aria-live="off"></ul></div></div>
      ${closed ? '' : `<form class="write" data-form="chat" data-id="${key}"><div><textarea aria-label="Message" maxlength="${limits.message}" rows="2" placeholder="Write to ${title}">${safe(text)}</textarea><button type="button" class="btn stop" data-halt="${key}" hidden><span>Stop</span></button><button type="submit" class="btn go" ${text.trim() ? '' : 'disabled'}><span>Send</span></button></div><p id="hint"></p></form>`}</div></div>`
    panel.hidden = false
    berth()
    held = true
    drawn = ''
    pulse(key)
    const area = panel.querySelector('textarea')
    area?.focus()
    area?.setSelectionRange(text.length, text.length)
    if (closed) panel.querySelector<HTMLElement>('.window')!.focus()
    if (!chatOf(key)) readChat(key).then(() => redraw(key)).catch(failed('This chat could not be read.'))
  }
  const sendButton = (form: HTMLElement) => form.querySelector<HTMLButtonElement>('[type=submit]')!
  const post = (form: HTMLElement) => {
    const key = form.dataset.id!
    const area = form.querySelector('textarea')!
    const text = area.value.trim()
    area.focus()
    if (!text) return
    if (channels.some((c) => c.id === key && !c.members.length)) return tell('Nobody is in this channel yet. Add agents in Settings first.')
    unsent.delete(key)
    area.value = ''
    sendButton(form).disabled = true
    say(key, text).then(() => {
      redraw(key)
      if (showing(key)) panel.querySelector('.lines')!.scrollTop = 0
    }).catch((error: unknown) => {
      failed('Your message could not be saved. It is back in the box.')(error)
      // Nothing that was typed may get lost, not even what came after it.
      const field = showing(key) ? panel.querySelector<HTMLTextAreaElement>('.write textarea') : null
      const both = [text, field?.value ?? unsent.get(key)].filter(Boolean).join('\n')
      unsent.set(key, both)
      if (!field) return
      field.value = both
      sendButton(panel).disabled = false
    })
  }
  const chat = (agent: Resident) => {
    talkbox(agent.id, safe(agent.name), face(agent), `<i class="state" data-live="idle">${statusOf(agent.id)}</i>. ${safe(describe(agent.mind))}`, `<b class="ring" role="img" tabindex="0" data-fill hidden><span></span></b>${button('Settings', 'plain', `data-agent="${agent.id}"`)}`, '')
    readFill(agent.id).then(() => pulse(agent.id)).catch((error: unknown) => console.error(error))
  }
  /** What two agents wrote to each other. */
  const peek = (id: string) => {
    const [a, b] = id.split('.').map((one) => safe(nameOf(one) ?? 'an agent who left'))
    talkbox(id, `${a} and ${b}`, pic('chat'), 'What these two wrote to each other. You can only read here.', '', '', true)
  }

  const typed = (form: HTMLElement, text: string) => {
    unsent.set(form.dataset.id!, text)
    sendButton(form).disabled = !text.trim()
  }
  /** Asks first, because an agent cannot remember again what it forgot. */
  const fresh = (agent: Resident) => ask(`Forget the conversation with ${safe(agent.name)}?`, `<p>${safe(agent.name)} forgets everything you talked about, and stops if it is working. You can still read all messages, and its files stay.</p>`, 'Forget', () => attempt(() => api().chat.fresh({ id: agent.id }), () => {
    emptied(agent.id)
    tell(`${agent.name} forgot your conversation.`)
  }))
  /** The buttons of a chat. */
  const press = ({ halt, allow, deny, again, fresh: clean, starter }: DOMStringMap) => {
    if (starter) {
      const area = panel.querySelector<HTMLTextAreaElement>('.write textarea')!
      const old = area.value.trim()
      area.value = !old || [...starters.agent, ...starters.channel].includes(old) ? starter : `${old}\n${starter}`
      typed(area.form!, area.value)
      area.focus()
      return true
    }
    const oops = failed('That did not work. Please try again.')
    if (halt) api().chat.stop({ id: halt }).catch(oops)
    else if (allow ?? deny) api().chat.permissionAnswer({ request: (allow ?? deny)!, allow: Boolean(allow) }).catch(oops)
    else if (again) api().chat.retry({ id: again }).catch(oops)
    else if (clean) fresh(residents.find((r) => r.id === clean)!)
    else return false
    return true
  }

  panel.addEventListener('keydown', (e) => {
    if (!(e.target instanceof HTMLTextAreaElement) || !e.target.closest('.write')) return
    if (!e.repeat) held = false
    if (held) return e.preventDefault()
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return
    e.preventDefault()
    if (!e.repeat) e.target.form!.requestSubmit()
  })
  panel.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-older]')) older() })
  // Newest is at the bottom and scrollTop counts up from there in negative numbers, so this is the space left above.
  panel.addEventListener('scroll', (e) => {
    const lines = e.target as HTMLElement
    if (lines.matches('.lines') && lines.scrollHeight - lines.clientHeight + lines.scrollTop < 300) older()
  }, true)
  return { talkbox, post, chat, peek, typed, hear, added, press }
}
export type Chat = ReturnType<typeof makeChat>
