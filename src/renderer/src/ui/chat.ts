import { type Line, limits } from '../../../shared/town'
import { chatOf, readChat, readOlder, say } from '../state/chats'
import { type Resident, channels, residents } from '../state/town'
import { statusText } from '../world/game'
import { button, face, pic, safe } from './html'
import type { Shell } from './shell'

/** The chat window. Agents and channels use the same one. */
export const makeChat = ({ game, panel, state, tell }: Shell) => {
  /** Text that was typed but not sent, by chat. */
  const unsent = new Map<string, string>()
  /** True while the key that opened the chat is still down, so it types nothing. */
  let held = false

  let turning = false

  const bubbles = (key: string) => {
    const chat = chatOf(key)
    if (!chat) return '<li class="quiet">Opening the chat…</li>'
    if (!chat.lines.length) return '<li class="quiet">No messages yet. Write the first one.</li>'
    return `${chat.more ? `<li class="older">${button('Show older messages', 'plain', 'data-older')}</li>` : ''}${chat.lines.map(bubble).join('')}`
  }
  const bubble = (t: Line, i: number, all: Line[]) => {
    const who = residents.find((r) => r.id === t.who)
    const more = all[i - 1]?.who === t.who && all[i - 1].name === t.name
    const text = `<p>${safe(t.text)}</p>`
    if (t.who === 'player') return `<li class="msg me${more ? ' more' : ''}">${text}</li>`
    return `<li class="msg${more ? ' more' : ''}" style="--team:${who?.color ?? '#d9c7a4'}">${more ? '' : who ? face(who) : pic('group')}<div>${more ? '' : `<b>${safe(who?.name ?? t.name)}</b>`}${text}</div></li>`
  }
  const showing = (key: string) => state.showing === `chat ${key}`
  /** Draws the messages again, if this chat is still open. */
  const redraw = (key: string) => {
    const lines = showing(key) && panel.querySelector('.lines ul')
    if (lines) lines.innerHTML = bubbles(key)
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
      <div class="room">${details && `<div class="extra" id="extra" hidden>${details}</div>`}<div class="lines" tabindex="0" role="log" aria-label="Messages"><ul>${bubbles(key)}</ul></div>
      <form class="write" data-form="chat" data-id="${key}"><div><textarea aria-label="Message" maxlength="${limits.message}" rows="2" placeholder="Write to ${title}">${safe(text)}</textarea><button class="btn go" ${text.trim() ? '' : 'disabled'}><span>Send</span></button></div><p>Enter sends. Shift + Enter starts a new line. Agents do not answer yet.</p></form></div></div>`
    panel.hidden = false
    state.showing = `chat ${key}`
    held = true
    const area = panel.querySelector('textarea')!
    area.focus()
    area.setSelectionRange(text.length, text.length)
    if (!chatOf(key)) readChat(key).then(() => redraw(key)).catch(failed('This chat could not be read.'))
  }
  const post = (form: HTMLElement) => {
    const key = form.dataset.id!
    const area = form.querySelector('textarea')!
    const text = area.value.trim()
    area.focus()
    if (!text) return
    unsent.delete(key)
    area.value = ''
    form.querySelector('button')!.disabled = true
    say(key, text).then(() => {
      if (channels.some((c) => c.id === key)) game.gather(key)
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
      panel.querySelector<HTMLButtonElement>('.write button')!.disabled = false
    })
  }
  const chat = (agent: Resident) => talkbox(agent.id, safe(agent.name), face(agent), `<i data-live="${agent.id}">${statusText[game.statusOf(agent.id)]}</i>`, button('Details', 'plain', `data-agent="${agent.id}"`), '')

  const typed = (form: HTMLElement, text: string) => {
    unsent.set(form.dataset.id!, text)
    form.querySelector('button')!.disabled = !text.trim()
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
  return { talkbox, post, chat, typed }
}
export type Chat = ReturnType<typeof makeChat>
