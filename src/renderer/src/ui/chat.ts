import type { Line } from '../../../shared/town'
import { type Resident, channels, profileOf, residents, save, saver } from '../state/town'
import { statusText } from '../world/game'
import { button, face, pic, safe } from './html'
import type { Shell } from './shell'

/** The chat window. Agents and channels use the same one. */
export const makeChat = ({ game, panel, state }: Shell) => {
  /** Text that was typed but not sent, by chat. */
  const unsent = new Map<string, string>()
  /** True while the key that opened the chat is still down, so it types nothing. */
  let held = false

  const linesOf = (key: string): Line[] => {
    const agent = residents.find((r) => r.id === key)
    if (!agent) return channels.find((c) => c.id === key)?.talk ?? []
    return profileOf(agent).talk ?? []
  }
  const bubbles = (key: string) => linesOf(key).map((t, i, all) => {
    const who = residents.find((r) => r.id === t.who)
    const more = all[i - 1]?.who === t.who
    const text = `<p>${safe(t.text)}</p>`
    if (t.who === 'player') return `<li class="msg me${more ? ' more' : ''}">${text}</li>`
    return `<li class="msg${more ? ' more' : ''}" style="--team:${who?.color ?? '#d9c7a4'}">${more ? '' : who ? face(who) : pic('group')}<div>${more ? '' : `<b>${safe(who?.name ?? t.name)}</b>`}${text}</div></li>`
  }).join('') || '<li class="quiet">No messages yet. Write the first one.</li>'
  const hint = () => (saver.ok ? 'Enter sends. Shift + Enter starts a new line. Agents do not answer yet.' : 'Saving does not work right now. Messages last until you close the app.')
  const talkbox = (key: string, title: string, icon: string, under: string, tools: string, details: string) => {
    const text = unsent.get(key) ?? ''
    panel.innerHTML = `<div class="window talkbox" role="dialog" aria-label="${title}"><header>${icon}<div><h2>${title}</h2><span>${under}</span></div>${tools}<button class="btn stop x" aria-label="Close" data-close>✕</button></header>
      <div class="room">${details && `<div class="extra" id="extra" hidden>${details}</div>`}<div class="lines" tabindex="0" role="log" aria-label="Messages"><ul>${bubbles(key)}</ul></div>
      <form class="write" data-form="chat" data-id="${key}"><div><textarea aria-label="Message" maxlength="4000" rows="2" placeholder="Write to ${title}">${safe(text)}</textarea><button class="btn go" ${text.trim() ? '' : 'disabled'}><span>Send</span></button></div><p>${hint()}</p></form></div></div>`
    panel.hidden = false
    state.showing = `chat ${key}`
    held = true
    const area = panel.querySelector('textarea')!
    area.focus()
    area.setSelectionRange(text.length, text.length)
  }
  const post = (form: HTMLElement) => {
    const key = form.dataset.id!
    const area = form.querySelector('textarea')!
    const text = area.value.trim()
    area.focus()
    if (!text) return
    const line = { who: 'player', name: 'You', text }
    const group = channels.find((c) => c.id === key)
    if (group) group.talk = [...group.talk, line].slice(-200)
    else {
      const own = profileOf(residents.find((r) => r.id === key)!)
      own.talk = [...(own.talk ?? []), line].slice(-200)
    }
    save()
    if (group) game.gather(key)
    unsent.delete(key)
    area.value = ''
    form.querySelector('button')!.disabled = true
    form.querySelector('p')!.textContent = hint()
    const lines = panel.querySelector('.lines')!
    lines.firstElementChild!.innerHTML = bubbles(key)
    lines.scrollTop = 0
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
  return { talkbox, post, chat, typed }
}
export type Chat = ReturnType<typeof makeChat>
