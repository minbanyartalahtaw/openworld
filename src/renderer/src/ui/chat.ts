import type { AgentEvent, Doing, Live } from '../../../shared/agent-events'
import { joined, talkKeys } from '../../../shared/speech'
import { type Attached, type Message, type Thread, limits } from '../../../shared/town'
import { allReady, attach, detach, letGo, photoNow, piecesOf, putBack, readPhoto, takePieces } from '../state/attach'
import { chatOf, readChat, readOlder, say } from '../state/chats'
import { dayOf, sizeOf } from '../state/files'
import { emptied, isBusy, liveOf, nowIn } from '../state/live'
import { clockOf } from '../state/records'
import { api } from '../state/store'
import { type Resident, channels, nameOf, residents } from '../state/town'
import { browserButton } from './browser'
import { button, face, pic, safe } from './html'
import { markdown } from './markdown'
import { drawContext, freshLeft, leftBox } from './left'
import { brainBox, brainButton } from './mind'
import type { Shell } from './shell'
import { stopButton } from './terminal'
import { liveBox, makeVoice, voiceButton } from './voice'

const short = (command: string) => {
  const line = command.trim().replace(/\s+/g, ' ')
  return line.length > 90 ? `${line.slice(0, 90)}…` : line
}
const doing: Record<Doing, (label: string) => string> = {
  read: (f) => `Reading ${f}`, write: (f) => `Writing ${f}`, edit: (f) => `Changing ${f}`,
  search: (f) => (f ? `Searching in ${f}` : 'Searching its files'), list: (f) => (f ? `Looking into ${f}` : 'Looking at its files'), message: (f) => `Writing to ${f}`,
  recall: () => 'Looking through its memories', remember: () => 'Remembering', change: () => 'Changing a memory', forget: () => 'Forgetting something',
  rule: () => 'Changing its instructions', skill: (f) => `Using the skill ${f}`, learn: (f) => `Writing the skill ${f}`, unlearn: (f) => `Removing the skill ${f}`, run: (f) => `Running ${short(f)}`,
  browse: (f) => `Opening ${f}`, use: (f) => (f ? `Using ${f}` : 'Using its browser'), signin: (f) => `Waiting until you are signed in at ${f}`, manual: (f) => (f ? `Reading the manual: ${f}` : 'Looking into the manual'),
  web: (f) => `Searching the web: ${f}`, page: (f) => `Reading ${f}`
}
/** What an agent asks for, after its name. The text it wants to write stands below. */
const wishes: Record<Exclude<Doing, 'recall' | 'skill' | 'manual' | 'web'>, (label: string) => string> = {
  run: () => 'wants to run this:', read: (f) => `wants to read ${f}.`, search: (f) => `wants to search in ${f}.`, list: (f) => `wants to look into ${f}.`,
  write: (f) => `wants to replace ${f}.`, edit: (f) => `wants to change ${f}.`, message: (f) => `wants to write to ${f}:`,
  remember: () => 'wants to remember this:', change: () => 'wants to change a memory to this:', forget: () => 'wants to forget this:',
  rule: () => 'wants to add this to its instructions:', learn: (f) => `wants to save to its skills: ${f}`, unlearn: (f) => `wants to remove its skill ${f}.`,
  browse: (f) => `wants to open ${f} in its browser:`, use: (f) => `wants to do this at ${f}:`, signin: (f) => `needs you to sign in at ${f}.`,
  page: (f) => `wants to read this page at ${f}:`
}
const answers = (name: Doing): [string, string] => (name === 'signin' ? ['Not now', 'I am signed in'] : ['Deny', 'Allow once'])
/** Several names in a sentence. */
const all = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? '')

const starters = { agent: ['What can you help me with?', 'What do you need from me to start?'], channel: ['Introduce yourselves, please.', 'Help me plan something together.'] }

const clipIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.7-7.7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const clip = (name: string, about: string, picture: string, more = '') => `<li class="clip" title="${safe(name)}">${picture || pic('page')}<div><b>${safe(name)}</b><span>${about}</span></div>${more}</li>`

const copyIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 9h11v12H9zM5 15H4V3h11v2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'

/** Makes one element like another and touches only what differs, so a selection and the scroll position stay. */
const follow = (old: Node, next: Node) => {
  if (old.nodeName !== next.nodeName) return (old as ChildNode).replaceWith(next)
  if (old instanceof Text && next instanceof Text) {
    if (old.data === next.data) return
    if (next.data.startsWith(old.data)) old.appendData(next.data.slice(old.data.length))
    else old.data = next.data
    return
  }
  if (old instanceof Element && next instanceof Element) for (const { name, value } of next.attributes) if (old.getAttribute(name) !== value) old.setAttribute(name, value)
  const [olds, nexts] = [[...old.childNodes], [...next.childNodes]]
  nexts.forEach((one, i) => { if (olds[i]) follow(olds[i], one); else old.appendChild(one) })
  olds.slice(nexts.length).forEach((one) => one.remove())
}
const written = new WeakMap<HTMLElement, string[]>()
/** Shows a text that is still being written. */
const write = (box: HTMLElement, text: string) => {
  const [old, next] = [written.get(box) ?? [], markdown(text, true)]
  next.forEach((html, i) => {
    if (html === old[i]) return
    const made = document.createElement('template')
    made.innerHTML = html
    const fresh = document.importNode(made.content, true).firstChild!
    if (box.childNodes[i]) follow(box.childNodes[i], fresh)
    else box.append(fresh)
  })
  while (box.childNodes.length > next.length) box.lastChild!.remove()
  written.set(box, next)
}
/** Puts text on the clipboard. The window has no right to use the clipboard by itself, only after a click. */
const copyText = (text: string) => {
  const fill = (e: ClipboardEvent) => {
    e.preventDefault()
    e.stopImmediatePropagation()
    e.clipboardData!.setData('text/plain', text)
  }
  document.addEventListener('copy', fill, { capture: true, once: true })
  const done = document.execCommand('copy')
  document.removeEventListener('copy', fill, true)
  return done
}

/** Whether a message goes on where the one before it ended, so the name is not shown again. */
const follows = (t: Message, before: Message | undefined) => {
  if (!before || before.to !== t.to) return false
  if (t.ran || before.ran) return before.name === t.name && ![t.who, before.who].includes('player') && [t, before].every((one) => one.ran || one.who !== 'note')
  return before.who === t.who && before.name === t.name
}
/** The commands that belong in one box with the one at `i`: the same agent, the same day, nothing between. */
const ranWith = (lines: Message[], i: number) => {
  const end = lines.findIndex((one, n) => n > i && (!one.ran || one.name !== lines[i].name || dayOf(one.at) !== dayOf(lines[i].at)))
  return lines.slice(i, end < 0 ? undefined : end)
}

/** What the chat needs from the window around it. */
type Around = Omit<Shell, 'game'>

/** The chat window. Agents and channels use the same one. */
export const makeChat = ({ panel, talk, stage, mark, state, modal, turnTo, berth, tell, attempt, ask, desk }: Around) => {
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
    return `<li class="fresh">${agent ? face(agent) : pic('channel')}<h3>${safe((agent ?? channel)!.name)}</h3><p>${safe(text)}</p><div class="ask">${empty ? button('Add agents', 'main', `data-edit="${key}"`) : starters[agent ? 'agent' : 'channel'].map((one) => `<button class="chip" data-starter="${one}">${one}</button>`).join('')}</div></li>`
  }
  const bubbles = (key: string) => {
    const chat = chatOf(key)
    if (!chat) return '<li class="quiet">Opening the chat…</li>'
    if (!chat.lines.length) return hello(key)
    return `${chat.more ? `<li class="older">${button('Show older messages', 'plain', 'data-older')}</li>` : ''}${chat.lines.map(bubble).join('')}`
  }
  const bubble = (t: Message, i: number, lines: Message[]) => {
    const before = lines[i - 1]
    const fresh = !before || dayOf(before.at) !== dayOf(t.at)
    if (t.ran && !fresh && before.ran && before.name === t.name) return ''
    return `${fresh ? `<li class="day"><span>${dayOf(t.at)}</span></li>` : ''}${t.ran ? ranBlock(ranWith(lines, i), fresh ? undefined : before) : words(t, fresh ? undefined : before)}`
  }
  const ranRow = ({ id, ran }: Message) => {
    const { command, output, code } = ran!
    const long = short(command) !== command.trim() ? `<pre>${safe(command)}</pre>` : ''
    return `<details data-ran="${id}"><summary title="Show what came out"><code>${safe(short(command))}</code>${code === null ? '' : code ? `<em class="oops">Failed (${code})</em>` : '<em>Done</em>'}</summary>${long}<pre tabindex="0">${output.trim() ? safe(output) : 'No output.'}</pre></details>`
  }
  /** Commands an agent ran one after another, in one box. Of a long list the last ones are open. */
  const ranBlock = (list: Message[], before: Message | undefined) => {
    const who = residents.find((r) => r.name === list[0].name) ?? residents.find((r) => r.id === state.chat)
    const more = follows(list[0], before)
    const old = list.length > 5 ? list.slice(0, -4) : []
    const rows = `${old.length ? `<details class="olds" data-ran="olds ${list[0].id}"><summary>${old.length} earlier commands</summary>${old.map(ranRow).join('')}</details>` : ''}${list.slice(old.length).map(ranRow).join('')}`
    return `<li class="msg${more ? ' same' : ''}" title="${clockOf(list[0].at)}" style="--team:${who?.color ?? '#d9c7a4'}">${more ? '' : who ? face(who) : pic('channel')}<div class="wide">${more ? '' : `<b>${safe(list[0].name)}</b>`}<div class="term"><p>Terminal<span>${list.length === 1 ? '1 command' : `${list.length} commands`}</span></p>${rows}</div></div></li>`
  }
  const attached = (files: Attached[]) => {
    const [photos, rest] = [files.filter((one) => one.picture), files.filter((one) => !one.picture)]
    return `${photos.length ? `<ul class="photos">${photos.map(({ id, name }) => `<li><button data-photo="${id}" title="${safe(name)}" aria-label="Show ${safe(name)} larger"><img data-view="${id}" alt=""></button></li>`).join('')}</ul>` : ''}${rest.length ? `<ul class="clips">${rest.map((one) => clip(one.name, sizeOf(one), '')).join('')}</ul>` : ''}`
  }
  const develop = (root: HTMLElement) => root.querySelectorAll<HTMLImageElement>('[data-view]').forEach((img) => {
    const id = Number(img.dataset['view'])
    const now = photoNow(id)
    if (now) img.src = now
    else readPhoto(id).then((src) => { if (src) img.src = src }).catch((error: unknown) => console.error('A photo could not be read', error))
  })
  const words = (t: Message, before: Message | undefined) => {
    if (t.who === 'note') return `<li class="aside"><span>${safe(t.text)}</span></li>`
    const who = residents.find((r) => r.id === t.who)
    const more = follows(t, before)
    const when = `title="${clockOf(t.at)}"`
    const to = t.to ? ` to ${safe(nameOf(t.to) ?? 'an agent')}` : ''
    const cut = t.stopped ? `<em>${t.text ? 'Stopped here' : 'Stopped before it answered'}</em>` : ''
    const text = `${t.text ? `<div class="say">${markdown(t.text).join('')}</div>` : ''}${cut}`
    const copy = t.text ? `<button class="copy" data-copy="${t.id}" aria-label="Copy message" title="Copy message">${copyIcon}</button>` : ''
    if (t.who === 'player') return `<li class="msg me${more ? ' same' : ''}" ${when}>${copy}<div>${t.files ? attached(t.files) : ''}${text}</div></li>`
    return `<li class="msg${more ? ' same' : ''}" ${when} style="--team:${who?.color ?? '#d9c7a4'}">${more ? '' : who ? face(who) : pic('channel')}<div>${more ? '' : `<b>${safe(who?.name ?? t.name)}${to}</b>`}${text}</div>${copy}</li>`
  }

  const askCards = (agent: Resident, live: Live) => {
    const who = safe(agent.name)
    const wish = (name: Doing, label: string) => (name in wishes ? wishes[name as keyof typeof wishes](label) : 'asks you for something.')
    return live.asks.map((a) => `<div class="card"><p><b>${who} ${safe(wish(a.name, a.label))}</b>${!a.why && (a.name === 'write' || a.name === 'edit') ? ` ${who} did not make this file.` : ''}</p>${!a.text ? '' : `<div class="wanted" tabindex="0">${safe(a.text)}</div>`}${a.why ? `<p class="reason">${safe(a.why)}</p>` : ''}${a.name === 'signin' ? `<p class="reason">Do it yourself in the browser of ${who}, with your own account. ${who} cannot see your password and waits.</p>` : ''}<div class="ask">${a.name === 'signin' ? button('Open the browser', 'info', `data-web="open" data-n="${agent.id}"`) : ''}${button(answers(a.name)[0], 'stop', `data-deny="${a.request}"`)}${button(answers(a.name)[1], 'go', `data-allow="${a.request}"`)}</div></div>`).join('')
  }
  const did = ({ name, label }: NonNullable<Live['tool']>) => safe(doing[name](label))
  const doingLine = (text: string, more = '') => `<p class="doing"><i></i><strong>${text}</strong>${more && `<span>${more}</span>`}</p>`
  const commandLine = (command: string) => `<div class="term"><pre tabindex="0"><code>${safe(command.trim())}</code></pre></div>`
  /** Says that an agent works, and with what. A command stands below in full. */
  const workLines = (live: Live) => {
    const tool = live.status === 'tool' ? live.tool : null
    const deeds = live.deeds.length ? `<ul class="deeds">${live.deeds.map((one) => `<li>${did(one)}</li>`).join('')}</ul>` : ''
    if (live.status === 'queued') return doingLine('Waiting until another agent is done')
    if (live.status === 'needs_user') return deeds
    if (live.status !== 'thinking' && !tool) return live.status === 'tool' ? deeds + doingLine('Working') : ''
    if (tool?.name === 'run') return `${deeds}${doingLine('Working', 'Running a command in the terminal')}${commandLine(tool.label)}`
    return deeds + doingLine('Working', tool ? did(tool) : live.text ? 'Writing the answer' : 'Thinking')
  }
  const runningLines = (agent: Resident, live: Live) => live.running.map(({ id, command }) => `<div class="job"><div>${doingLine('Still running in the background')}${commandLine(command)}</div>${stopButton(agent.id, id)}</div>`).join('')
  /** An agent that writes in this chat right now. */
  const present = (key: string, agent: Resident, live: Live) => {
    const who = safe(agent.name)
    const error = live.error && `<div class="card bad"><p>${safe(live.error.text)}</p><div class="ask">${['signin', 'model', 'billing'].includes(live.error.trouble) ? button('App Settings', 'info', `data-settings="${live.error.trouble === 'model' ? 'agents' : 'ai'}"`) : ''}${button('Try again', 'go', `data-again="${key}"`)}</div></div>`
    const more = chatOf(key)?.lines.at(-1)?.ran && chatOf(key)?.lines.at(-1)?.name === agent.name
    return `<li class="msg${more ? ' same' : ''}" style="--team:${agent.color}">${more ? '' : face(agent)}<div class="wide">${more ? '' : `<b>${who}</b>`}${live.text ? `<div class="say typing" data-who="${agent.id}"></div>` : ''}${workLines(live)}${askCards(agent, live)}${error || ''}${runningLines(agent, live)}</div></li>`
  }
  /** An agent that is busy somewhere else, but because of this chat, or although you wait for it here. */
  const elsewhere = (key: string, agent: Resident, live: Live) => {
    if (live.status === 'error') return ''
    const { root, from } = live.task!
    const own = root.id === key ? workLines(live)
      : doingLine(`Busy ${root.kind === 'channel' ? `in ${safe(channels.find((c) => c.id === root.id)?.name ?? 'a channel')}` : `with something for ${safe(nameOf(from) ?? 'another agent')}`}`)
    return `<li class="msg" style="--team:${agent.color}">${face(agent)}<div class="wide"><b>${safe(agent.name)}</b>${own}${askCards(agent, live)}</div></li>`
  }
  /** What is going on right now, under the saved messages. */
  const current = (key: string) => {
    const { here, away, waiting } = nowIn(key)
    const known = (list: [string, Live][]) => list.flatMap(([id, live]): [Resident, Live][] => residents.filter((r) => r.id === id).map((r) => [r, live]))
    const idle = waiting.filter((w) => !here.some(([id]) => id === w.who))
    return known(here).map(([agent, live]) => present(key, agent, live)).join('') + known(away).map(([agent, live]) => elsewhere(key, agent, live)).join('')
      + idle.map(({ who, on }) => `<li class="aside"><span>${safe(nameOf(who) ?? 'An agent')} is waiting for ${safe(all(on.map((id) => nameOf(id) ?? 'an agent')))}</span></li>`).join('')
  }
  const showing = (key: string) => state.chat === key
  /** Draws the messages again, if this chat is still open. */
  const redraw = (key: string) => {
    const lines = showing(key) && stage().querySelector<HTMLElement>('.said')
    if (!lines) return
    const open = [...lines.querySelectorAll<HTMLElement>('details[open]')].map(({ dataset }) => dataset['ran'])
    lines.innerHTML = bubbles(key)
    develop(lines)
    lines.querySelectorAll<HTMLDetailsElement>('details').forEach((one) => { one.open = open.includes(one.dataset['ran']) })
  }
  /** Draws what the agent is doing. The text grows in place, so a part of it can stay selected. */
  const pulse = (key: string) => {
    const box = showing(key) && stage().querySelector<HTMLElement>('.now')
    if (!box) return
    const html = current(key)
    if (html !== drawn || !box.childElementCount !== !html) box.innerHTML = drawn = html
    for (const typing of box.querySelectorAll<HTMLElement>('.typing')) {
      const text = nowIn(key).here.find(([id]) => id === typing.dataset.who)?.[1].text ?? ''
      write(typing, text)
    }
    const hint = stage().querySelector('#hint')
    if (!hint) return
    const busy = isBusy(key)
    stage().querySelector<HTMLElement>('[data-halt]')!.hidden = !busy
    const text = voice.hintOf(key) || (busy ? 'What you write now is answered next. Stop ends everything that was started here.' : hintOf(key))
    if (hint.textContent !== text) hint.textContent = text
  }
  const hintOf = (key: string) => {
    const channel = channels.find((c) => c.id === key)
    if (channel && !channel.members.length) return 'Nobody is in this channel yet. Add agents in Settings, and they can answer.'
    return `Enter sends. Shift + Enter starts a new line. Hold ${talkKeys} to speak.${channel ? ` ${nameOf(channel.lead) ?? 'The lead'} answers, and asks the others when that helps.` : ''}`
  }
  const shown = () => state.chat || null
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
  const pinned = (key: string) => piecesOf(key).map(({ id, name, size, src, ready }) => clip(name, ready ? sizeOf({ size }) : 'Getting it ready…', src && `<img src="${src}" alt="">`, `<button type="button" data-detach="${id}" aria-label="Remove ${safe(name)}">✕</button>`)).join('')
  const canSend = (key: string, text: string) => !voice.on(key) && allReady(key) && Boolean(text.trim() || piecesOf(key).length)
  const repin = (key: string) => {
    const form = showing(key) && stage().querySelector<HTMLElement>('.write')
    if (!form) return
    form.querySelector('.pins')!.innerHTML = pinned(key)
    sendButton(form).disabled = !canSend(key, form.querySelector('textarea')!.value)
  }
  const add = (files: File[]) => {
    const key = shown()
    if (!key || !files.length) return
    attach(key, files, () => repin(key)).then((problem) => { if (problem) tell(problem) }).catch(failed('The file could not be attached.'))
    stage().querySelector<HTMLElement>('.write textarea')?.focus()
  }
  const enlarge = (img: HTMLImageElement, name: string) => {
    const box = document.createElement('dialog')
    box.className = 'viewer'
    box.ariaLabel = name
    box.innerHTML = `<img src="${img.src}" alt="${safe(name)}"><button class="btn stop x" aria-label="Close">✕</button>`
    box.addEventListener('click', (e) => {
      e.stopPropagation()
      box.close()
    })
    box.addEventListener('close', () => box.remove())
    document.body.append(box)
    box.showModal()
  }
  /** Shows where a link goes, because its text can say something else. */
  const leave = (address: string) => {
    const box = document.createElement('dialog')
    box.className = 'window leave'
    box.ariaLabel = 'Open this link?'
    box.innerHTML = `<h2>Open this link?</h2><p>This opens <b>${safe(new URL(address).host)}</b> in your browser.</p><div class="where" tabindex="0">${safe(address)}</div><div class="ask">${button('Cancel', 'plain', 'autofocus')}${button('Open in browser', 'go', 'data-leave')}</div>`
    box.addEventListener('click', (e) => {
      e.stopPropagation()
      const target = e.target as HTMLElement
      if (target.closest('[data-leave]')) api().app.openLink({ url: address }).catch(failed('The link could not be opened.'))
      if (target === box || target.closest('button')) box.close()
    })
    box.addEventListener('close', () => box.remove())
    document.body.append(box)
    box.showModal()
  }
  const copy = (hit: HTMLElement) => {
    const id = Number(hit.dataset['copy'])
    const text = id ? chatOf(state.chat)?.lines.find((one) => one.id === id)?.text : hit.closest('.code')?.querySelector('pre')?.textContent
    if (!text || !copyText(text)) return tell('That could not be copied. Select the text and press Ctrl + C.')
    hit.dataset['copied'] = ''
    if (!id) hit.textContent = 'Copied'
    setTimeout(() => {
      delete hit.dataset['copied']
      if (!id) hit.textContent = 'Copy'
    }, 1400)
  }
  /** `closed` shows a chat that you can only read. `calm` draws the open chat again and leaves the rest as it is. */
  const talkbox = (key: string, title: string, icon: string, under: string, tools: string, details: string, closed = false, calm = false) => {
    const text = unsent.get(key) ?? ''
    const was = state.chat
    const back = calm ? stage().querySelector('.back')?.outerHTML ?? '' : turnTo(`chat ${key}`)
    const root = stage()
    const [top, writing] = [root.querySelector('.lines')?.scrollTop ?? 0, root.contains(document.activeElement)]
    root.innerHTML = `<div class="window talkbox${was && was !== key ? ' turn' : ''}" role="dialog" ${modal()} aria-label="${title}" tabindex="-1"><header>${back}${icon}<div><h2 title="${title}">${title}</h2>${under}</div>${tools}<button class="btn stop x" aria-label="Close" data-close>✕</button></header>
      <div class="room">${details && `<div class="extra" id="extra" hidden>${details}</div>`}<div class="lines" tabindex="0" role="log" aria-label="Messages"><div><ul class="said">${bubbles(key)}</ul><ul class="now" aria-live="off"></ul></div></div>
      ${closed ? '' : `<form class="write" data-form="chat" data-id="${key}"><div><ul class="pins clips" aria-label="Attached">${pinned(key)}</ul><input type="file" multiple hidden><button type="button" class="pin" data-attach title="Attach files. You can also paste or drop them here." aria-label="Attach files">${clipIcon}</button>${voiceButton}${liveBox}<textarea aria-label="Message" maxlength="${limits.message}" rows="2" placeholder="Write to ${title}">${safe(text)}</textarea><button type="button" class="btn stop" data-halt="${key}" hidden><span>Stop</span></button><button type="submit" class="btn go" ${canSend(key, text) ? '' : 'disabled'}><span>Send</span></button></div><p id="hint"></p></form>`}</div></div>`
    root.hidden = false
    develop(root)
    mark()
    berth()
    held = !calm
    drawn = ''
    voice.draw()
    pulse(key)
    if (calm) root.querySelector('.lines')!.scrollTop = top
    if (calm && !writing) return
    const area = root.querySelector('textarea')
    area?.focus()
    area?.setSelectionRange(text.length, text.length)
    if (closed) root.querySelector<HTMLElement>('.window')!.focus()
    if (!chatOf(key)) readChat(key).then(() => redraw(key)).catch(failed('This chat could not be read.'))
  }
  const sendButton = (form: HTMLElement) => form.querySelector<HTMLButtonElement>('[type=submit]')!
  const post = (form: HTMLElement) => {
    const key = form.dataset.id!
    const area = form.querySelector('textarea')!
    const text = area.value.trim()
    area.focus()
    if (!canSend(key, text)) return
    if (channels.some((c) => c.id === key && !c.members.length)) return tell('Nobody is in this channel yet. Add agents in Settings first.')
    const pieces = takePieces(key)
    unsent.delete(key)
    area.value = ''
    repin(key)
    say(key, text, pieces.map(({ name, bytes, view }) => ({ name, bytes, view }))).then(() => {
      letGo(pieces)
      desk.turned()
      redraw(key)
      if (showing(key)) stage().querySelector('.lines')!.scrollTop = 0
    }).catch((error: unknown) => {
      failed('Your message could not be saved. It is back in the box.')(error)
      // Nothing that was typed may get lost, not even what came after it.
      const field = showing(key) ? stage().querySelector<HTMLTextAreaElement>('.write textarea') : null
      const both = [text, field?.value ?? unsent.get(key)].filter(Boolean).join('\n')
      unsent.set(key, both)
      putBack(key, pieces)
      if (!field) return
      field.value = both
      repin(key)
    })
  }
  const chat = (agent: Resident, calm = false) => {
    talkbox(agent.id, safe(agent.name), face(agent), brainButton(agent), `${leftBox(agent)}${browserButton(agent)}${button('Settings', 'plain', `data-agent="${agent.id}"`)}`, '', false, calm)
    stage().querySelector('.window')!.insertAdjacentHTML('beforeend', brainBox(agent))
    freshLeft()
  }
  /** What two agents wrote to each other. */
  const peek = (id: string) => {
    const [a, b] = id.split('.').map((one) => safe(nameOf(one) ?? 'an agent who left'))
    talkbox(id, `${a} and ${b}`, pic('chat'), '<span>What these two wrote to each other. You can only read here.</span>', '', '', true)
  }

  const voice = makeVoice({
    form: () => writable(),
    changed: (form) => {
      sendButton(form).disabled = !canSend(form.dataset.id!, form.querySelector('textarea')!.value)
      pulse(form.dataset.id!)
    },
    put: (key, words) => {
      const area = showing(key) ? stage().querySelector<HTMLTextAreaElement>('.write textarea') : null
      const all = joined(area?.value ?? unsent.get(key) ?? '', words)
      const text = all.slice(0, limits.message)
      if (all.length > text.length) tell('The message is full, so the last words were left out.')
      unsent.set(key, text)
      if (!area) return
      area.value = text
      typed(area.form!, text)
      area.focus()
      area.setSelectionRange(text.length, text.length)
    },
    send: (key) => { if (showing(key)) stage().querySelector<HTMLFormElement>('.write')?.requestSubmit() },
    tell
  })
  const typed = (form: HTMLElement, text: string) => {
    unsent.set(form.dataset.id!, text)
    sendButton(form).disabled = !canSend(form.dataset.id!, text)
  }
  /** Asks first, because an agent cannot remember again what it forgot. */
  const fresh = (agent: Resident) => ask(`Forget the conversation with ${safe(agent.name)}?`, `<p>${safe(agent.name)} forgets everything you talked about, and stops if it is working. You can still read all messages, and its files stay.</p>`, 'Forget', () => attempt(() => api().chat.fresh({ id: agent.id }), () => {
    emptied(agent.id)
    drawContext(agent.id)
    tell(`${agent.name} forgot your conversation.`)
  }))
  /** The buttons of a chat. */
  const press = ({ halt, allow, deny, again, fresh: clean, starter, kill, id, attach: pick, detach: off, photo, copy: copied, voice: speak }: DOMStringMap) => {
    if (speak !== undefined) {
      voice.press()
      return true
    }
    if (copied !== undefined) return true
    if (pick !== undefined) {
      stage().querySelector<HTMLInputElement>('.write [type=file]')!.click()
      return true
    }
    if (off) {
      detach(state.chat, Number(off))
      repin(state.chat)
      stage().querySelector<HTMLElement>('.write textarea')?.focus()
      return true
    }
    if (photo) {
      const img = stage().querySelector<HTMLImageElement>(`[data-view="${photo}"]`)
      if (img?.src) enlarge(img, img.closest('button')!.title)
      return true
    }
    if (starter) {
      const area = stage().querySelector<HTMLTextAreaElement>('.write textarea')!
      const old = area.value.trim()
      area.value = !old || [...starters.agent, ...starters.channel].includes(old) ? starter : `${old}\n${starter}`
      typed(area.form!, area.value)
      area.focus()
      return true
    }
    const oops = failed('That did not work. Please try again.')
    if (kill && id) api().agents.stopCommand({ id, command: kill }).catch(oops)
    else if (halt) api().chat.stop({ id: halt }).catch(oops)
    else if (allow ?? deny) api().chat.permissionAnswer({ request: (allow ?? deny)!, allow: Boolean(allow) }).catch(oops)
    else if (again) api().chat.retry({ id: again }).catch(oops)
    else if (clean) fresh(residents.find((r) => r.id === clean)!)
    else return false
    return true
  }

  const writable = () => stage().querySelector<HTMLElement>('.talkbox .write')
  const light = (on: boolean) => stage().querySelector('.talkbox')?.classList.toggle('dropping', on)
  document.addEventListener('paste', (e) => {
    const [target, data] = [e.target as HTMLElement, e.clipboardData]
    const files = [...data?.files ?? []]
    if (!files.length || !writable() || document.querySelector('dialog[open]') || (target.closest('input, textarea') && !target.closest('.write'))) return
    if (files.length === 1 && files[0].name === 'image.png' && data!.getData('text/plain').trim()) return
    e.preventDefault()
    add(files)
  })
  for (const root of [panel, talk]) {
    const over = (e: DragEvent) => e.dataTransfer?.types.includes('Files') && (e.target as HTMLElement).closest('.talkbox') && writable()
    root.addEventListener('dragover', (e) => {
      if (!over(e)) return
      e.preventDefault()
      e.dataTransfer!.dropEffect = 'copy'
      light(true)
    })
    root.addEventListener('dragleave', (e) => { if (!(e.relatedTarget as HTMLElement | null)?.closest?.('.talkbox')) light(false) })
    root.addEventListener('drop', (e) => {
      if (!over(e)) return
      e.preventDefault()
      light(false)
      add([...e.dataTransfer!.files])
    })
    root.addEventListener('change', (e) => {
      const field = e.target as HTMLInputElement
      if (field.type !== 'file' || !field.closest('.write')) return
      add([...field.files ?? []])
      field.value = ''
    })
    root.addEventListener('keydown', (e) => {
      if (!(e.target instanceof HTMLTextAreaElement) || !e.target.closest('.write')) return
      if (!e.repeat) held = false
      if (held) return e.preventDefault()
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return
      e.preventDefault()
      if (!e.repeat) e.target.form!.requestSubmit()
    })
    root.addEventListener('click', (e) => {
      const target = e.target as HTMLElement
      if (target.closest('[data-older]')) older()
      const hit = target.closest<HTMLElement>('.say [data-copy], .copy')
      if (hit) copy(hit)
      const link = target.closest<HTMLAnchorElement>('[data-link]')
      if (!link) return
      e.preventDefault()
      if (getSelection()?.isCollapsed !== false) leave(link.href)
    })
    // Newest is at the bottom and scrollTop counts up from there in negative numbers, so this is the space left above.
    root.addEventListener('scroll', (e) => {
      const lines = e.target as HTMLElement
      if (lines.matches('.lines') && lines.scrollHeight - lines.clientHeight + lines.scrollTop < 300) older()
    }, true)
  }
  return { talkbox, post, chat, peek, typed, hear, added, press, askCards: (agent: Resident) => { const live = liveOf(agent.id); return live ? askCards(agent, live) : '' } }
}
export type Chat = ReturnType<typeof makeChat>
