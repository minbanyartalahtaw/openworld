import type { AgentEvent, Doing, Live } from '../../../shared/agent-events'
import { type Message, limits } from '../../../shared/town'
import { chatOf, readChat, readOlder, say } from '../state/chats'
import { isBusy, liveOf, statusOf } from '../state/live'
import { describe } from '../state/mind'
import { api } from '../state/store'
import { type Resident, channels, residents } from '../state/town'
import { button, face, pic, safe } from './html'
import type { Shell } from './shell'

const doing: Record<Doing, (label: string) => string> = {
  read: (f) => `Reading ${f}`, write: (f) => `Writing ${f}`, edit: (f) => `Changing ${f}`,
  search: (f) => (f ? `Searching in ${f}` : 'Searching its files'), list: (f) => (f ? `Looking into ${f}` : 'Looking at its files')
}

/** What the chat needs from the window around it. `gather` is told when somebody wrote in a channel. */
type Around = Omit<Shell, 'game'> & { gather: (channel: string) => void }

/** The chat window. Agents and channels use the same one. */
export const makeChat = ({ gather, panel, state, tell, attempt, ask }: Around) => {
  /** Text that was typed but not sent, by chat. */
  const unsent = new Map<string, string>()
  /** True while the key that opened the chat is still down, so it types nothing. */
  let held = false
  let turning = false
  let drawn = ''
  let beat = 0

  const bubbles = (key: string) => {
    const chat = chatOf(key)
    if (!chat) return '<li class="quiet">Opening the chat…</li>'
    if (!chat.lines.length) return '<li class="quiet">No messages yet. Write the first one.</li>'
    return `${chat.more ? `<li class="older">${button('Show older messages', 'plain', 'data-older')}</li>` : ''}${chat.lines.map(bubble).join('')}`
  }
  const bubble = (t: Message, i: number, all: Message[]) => {
    const who = residents.find((r) => r.id === t.who)
    const more = all[i - 1]?.who === t.who && all[i - 1].name === t.name
    const cut = t.stopped ? `<em>${t.text ? 'Stopped here' : 'Stopped before it answered'}</em>` : ''
    const text = `${t.text ? `<p>${safe(t.text)}</p>` : ''}${cut}`
    if (t.who === 'player') return `<li class="msg me${more ? ' more' : ''}">${text}</li>`
    return `<li class="msg${more ? ' more' : ''}" style="--team:${who?.color ?? '#d9c7a4'}">${more ? '' : who ? face(who) : pic('group')}<div>${more ? '' : `<b>${safe(who?.name ?? t.name)}</b>`}${text}</div></li>`
  }

  /** What is going on right now, under the saved messages. */
  const present = (agent: Resident, live: Live) => {
    const who = safe(agent.name)
    const cards = live.asks.map((a) => `<div class="card"><p><b>${who} wants to ${a.name === 'write' ? 'replace' : 'change'} ${safe(a.label)}.</b> ${who} did not make this file.</p><div class="ask">${button('Deny', 'stop', `data-deny="${a.request}"`)}${button('Allow once', 'go', `data-allow="${a.request}"`)}</div></div>`).join('')
    const error = live.error && `<div class="card bad"><p>${safe(live.error.text)}</p><div class="ask">${['signin', 'model', 'billing'].includes(live.error.trouble) ? button('AI settings', 'info', 'data-open="ai"') : ''}${button('Try again', 'go', `data-again="${agent.id}"`)}</div></div>`
    const now = live.status === 'queued' ? 'Waiting until another agent is done' : live.status === 'tool' && live.tool ? safe(doing[live.tool.name](live.tool.label)) : live.status === 'thinking' && !live.text ? 'Thinking' : ''
    return `<li class="msg" style="--team:${agent.color}">${face(agent)}<div><b>${who}</b>${live.text ? '<p class="typing"></p>' : ''}${now ? `<span class="doing"><i></i>${now}</span>` : ''}${cards}${error || ''}</div></li>`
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
    const [agent, live] = [residents.find((r) => r.id === key), liveOf(key)]
    const status = panel.querySelector('[data-live]')
    if (status && status.textContent !== statusOf(key)) status.textContent = statusOf(key)
    const html = agent && live ? present(agent, live) : ''
    if (html !== drawn || !box.childElementCount !== !html) box.innerHTML = drawn = html
    const typing = box.querySelector('.typing')
    if (typing && live) {
      const node = typing.firstChild ?? typing.appendChild(document.createTextNode(''))
      const old = node.nodeValue ?? ''
      if (live.text.startsWith(old)) (node as Text).appendData(live.text.slice(old.length))
      else node.nodeValue = live.text
    }
    const busy = isBusy(key)
    panel.querySelector<HTMLElement>('[data-halt]')!.hidden = !busy
    const hint = panel.querySelector('#hint')!
    const text = busy ? `${agent!.name} is working. What you write now is answered next.` : hintOf(key)
    if (hint.textContent !== text) hint.textContent = text
  }
  const hintOf = (key: string) => `Enter sends. Shift + Enter starts a new line.${channels.some((c) => c.id === key) ? ' Agents do not answer in channels yet.' : ''}`
  /** An agent did something. */
  const hear = (key: string, event?: AgentEvent) => {
    if (!showing(key)) return
    if (event?.type === 'message_done') redraw(key)
    if (event?.type === 'text_delta') {
      cancelAnimationFrame(beat)
      beat = requestAnimationFrame(() => pulse(key))
    } else pulse(key)
  }

  const failed = (text: string) => (error: unknown) => {
    console.error(error)
    tell(text)
  }
  /** Reads one page further back. */
  const older = () => {
    const key = panel.querySelector<HTMLElement>('.write')?.dataset.id
    if (!key || turning || !chatOf(key)?.more) return
    turning = true
    readOlder(key).then(() => redraw(key)).catch(failed('Older messages could not be read.')).finally(() => { turning = false })
  }
  const talkbox = (key: string, title: string, icon: string, under: string, tools: string, details: string) => {
    const text = unsent.get(key) ?? ''
    panel.innerHTML = `<div class="window talkbox" role="dialog" aria-label="${title}"><header>${icon}<div><h2>${title}</h2><span>${under}</span></div>${tools}<button class="btn stop x" aria-label="Close" data-close>✕</button></header>
      <div class="room">${details && `<div class="extra" id="extra" hidden>${details}</div>`}<div class="lines" tabindex="0" role="log" aria-label="Messages"><div><ul class="said">${bubbles(key)}</ul><ul class="now" aria-live="off"></ul></div></div>
      <form class="write" data-form="chat" data-id="${key}"><div><textarea aria-label="Message" maxlength="${limits.message}" rows="2" placeholder="Write to ${title}">${safe(text)}</textarea><button type="button" class="btn stop" data-halt="${key}" hidden><span>Stop</span></button><button type="submit" class="btn go" ${text.trim() ? '' : 'disabled'}><span>Send</span></button></div><p id="hint"></p></form></div></div>`
    panel.hidden = false
    state.showing = `chat ${key}`
    held = true
    drawn = ''
    pulse(key)
    const area = panel.querySelector('textarea')!
    area.focus()
    area.setSelectionRange(text.length, text.length)
    if (!chatOf(key)) readChat(key).then(() => redraw(key)).catch(failed('This chat could not be read.'))
  }
  const sendButton = (form: HTMLElement) => form.querySelector<HTMLButtonElement>('[type=submit]')!
  const post = (form: HTMLElement) => {
    const key = form.dataset.id!
    const area = form.querySelector('textarea')!
    const text = area.value.trim()
    area.focus()
    if (!text) return
    unsent.delete(key)
    area.value = ''
    sendButton(form).disabled = true
    say(key, text).then(() => {
      if (channels.some((c) => c.id === key)) gather(key)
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
  const chat = (agent: Resident) => talkbox(agent.id, safe(agent.name), face(agent), `<i data-live>${statusOf(agent.id)}</i>. ${safe(describe(agent.mind))}`, `${button('Start fresh', 'plain', `data-fresh="${agent.id}"`)}${button('Details', 'plain', `data-agent="${agent.id}"`)}`, '')

  const typed = (form: HTMLElement, text: string) => {
    unsent.set(form.dataset.id!, text)
    sendButton(form).disabled = !text.trim()
  }
  /** Asks first, because an agent cannot remember again what it forgot. */
  const fresh = (agent: Resident) => ask(`Start fresh with ${safe(agent.name)}?`, `<p>${safe(agent.name)} forgets this conversation, and stops if it is working. You can still read all messages here, and its files stay.</p>`, 'Start fresh', () => attempt(() => api().chat.fresh({ id: agent.id }), () => {
    chat(agent)
    tell(`${agent.name} starts fresh from your next message.`)
  }))
  /** The buttons of a chat. */
  const press = ({ halt, allow, deny, again, fresh: clean }: DOMStringMap) => {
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
  return { talkbox, post, chat, typed, hear, press }
}
export type Chat = ReturnType<typeof makeChat>
