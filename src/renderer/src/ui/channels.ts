import { type ChannelStyle, firstStyle, offers, styleNames } from '../../../shared/shop'
import { type Channel, limits } from '../../../shared/town'
import { mayMeet } from '../state/purse'
import { type Resident, channels, dropChannel, most, nameOf, residents, saveChannel, streetNote, tones } from '../state/town'
import { now } from '../world/plan'
import { headcount } from '../world/village'
import type { Chat } from './chat'
import { bare, button, face, flaw, none, pageEnd, pic, safe, toneButtons } from './html'
import { meetingOf } from './icons'
import type { Shell } from './shell'

/** The channel list, a channel's chat, and creating, editing and deleting channels. */
export const makeChannels = ({ game, panel, state, desk, open, close, applySoon, retitle, frame, apply, tell, ask, attempt }: Shell, { talkbox }: Chat, planner: (on: boolean) => boolean) => {
  let order: Resident[] = []
  let seek = ''
  let word = ''
  /** Changes go to main one after the other. */
  let line: Promise<void> = Promise.resolve()

  const remove = (c: Channel) => ask(`Delete ${safe(c.name)}?`, `<p>The meeting place and ${c.count} ${c.count === 1 ? 'message' : 'messages'} go away. The ${headcount(c)} stay in town.</p>`, 'Delete', () => attempt(() => line.then(() => dropChannel(c.id)), (undo) => {
    apply()
    tell(`${c.name} was deleted.`, undo)
  }))
  const rows = () => channels.filter((c) => c.name.toLowerCase().includes(word.trim().toLowerCase())).map((c) => `<li class="agent" style="--team:${c.color}"><button class="about" data-channel="${c.id}" aria-label="Open the chat of ${safe(c.name)}">${pic('channel')}<div><b>${safe(c.name)}</b><span>${headcount(c)}${c.lead ? `. Lead: ${safe(nameOf(c.lead)!)}` : ''}</span>${now.plan.spots.has(c.id) ? '' : '<span class="no">No free place on the map. Make room in Layout.</span>'}</div></button></li>`).join('') || none('No group with that name.')
  const list = () => {
    word = ''
    return channels.length ? open('channels', 'Groups', pic('channel'), `<input class="field" id="search" aria-label="Search groups" placeholder="Search groups"><ul class="places tall">${rows()}</ul><div class="ask foot">${button(channels.length < most ? 'New group' : `Full: ${most} groups`, 'main', `data-edit="" ${channels.length < most ? '' : 'disabled'}`, 'channel')}</div>`)
    : open('channels', 'Groups', pic('channel'), bare(pic('channel'), 'No groups yet', 'A group is a team chat for several agents, with its own meeting place in town.', button('New group', 'main', 'data-edit=""', 'channel')))
  }
  const find = (text: string) => {
    word = text
    panel.querySelector('.places')!.innerHTML = rows()
  }
  const show = (id: string, calm = false) => {
    const c = channels.find((o) => o.id === id)
    if (!c) return
    const people = c.members.map((m) => residents.find((r) => r.id === m)!)
    const here = people.length && now.plan.spots.has(id)
    talkbox(id, safe(c.name), pic('channel'), `<span>${safe(c.about) || headcount(c)}</span>`, button(headcount(c), 'plain', 'data-extra aria-expanded="false" aria-controls="extra"') + button('Settings', 'plain', `data-edit="${id}"`), `<ul class="crew">${people.map((r) => `<li style="--team:${r.color}">${face(r)}<span>${safe(r.name)}</span>${r.id === c.lead ? '<b class="chip make">★ Lead</b>' : ''}</li>`).join('') || none('Nobody is in this group yet.')}</ul>
      <div class="ask">${button('Call everyone', 'main', `data-call="${id}" ${here ? '' : 'disabled'}`)}</div>`, false, calm)
  }
  const crewRows = () => order.filter((r) => r.name.toLowerCase().includes(seek.trim().toLowerCase())).map((r) => {
    const on = state.draft!.members.includes(r.id)
    const lead = state.draft!.lead === r.id
    return `<li><button class="tick" role="checkbox" aria-checked="${on}" data-member="${r.id}" ${!on && state.draft!.members.length >= most ? 'disabled' : ''}><i></i>${face(r)}<span>${safe(r.name)}</span></button>${on ? `<button class="btn ${lead ? 'main' : 'plain'}" data-lead="${r.id}" aria-pressed="${lead}"><span>${lead ? '★ Lead' : 'Make lead'}</span></button>` : ''}</li>`
  }).join('') || none(order.length ? 'No agent with that name.' : 'No agents yet. You can make the group now and add agents later.')
  const crewDraw = () => {
    const focus = document.activeElement instanceof HTMLElement ? document.activeElement.dataset : {}
    const [name, id] = focus.member ? ['member', focus.member] : ['lead', focus.lead]
    panel.querySelector('.choose')!.innerHTML = crewRows()
    panel.querySelector('#crew')!.textContent = `${state.draft!.members.length} of ${most}`
    if (id) (panel.querySelector<HTMLElement>(`[data-${name}="${id}"]`) ?? panel.querySelector<HTMLElement>(`[data-member="${id}"]`))?.focus()
  }
  const meetings = ({ style, color }: Channel) => {
    const mine = styleNames.filter((one) => mayMeet(one) || one === style)
    return mine.length < 2 ? '' : `<h3>Meeting place</h3><div class="hats items">${mine.map((one) => `<button type="button" aria-pressed="${one === style}" data-meet="${one}"><img src="${meetingOf(one, color)}" alt="" draggable="false"><b>${offers[one].name}</b></button>`).join('')}</div>`
  }
  const edit = (id: string) => {
    const old = channels.find((c) => c.id === id)
    if (!old && channels.length >= most) return
    const next: Channel = old ? { ...old, members: [...old.members] } : { id: '', name: '', about: '', color: tones.find((t) => !channels.some((c) => c.color === t)) ?? tones[0], style: firstStyle, members: [], lead: null, count: 0, last: null }
    seek = ''
    order = [...residents].sort((a, b) => Number(next.members.includes(b.id)) - Number(next.members.includes(a.id)))
    state.draft = next
    open(old ? `channel ${id}` : 'edit', old ? safe(old.name) : 'New group', pic('channel'), `${old ? `<p class="top">${headcount(old)}</p>` : ''}<form id="draft" data-form="draft"><label for="cname">Name</label><input class="field" id="cname" maxlength="${limits.name}" required pattern=".*\\S.*" title="Write a name" value="${safe(next.name)}" placeholder="Garden team"><label for="cabout">What is it for?</label><input class="field" id="cabout" maxlength="${limits.about}" value="${safe(next.about)}" placeholder="Plan the flowers"></form>
      <h3>Members <span id="crew">${next.members.length} of ${most}</span></h3>${order.length > 4 ? '<input class="field" id="seek" aria-label="Search agents" placeholder="Search agents">' : ''}<ul class="choose">${crewRows()}</ul>
      <h3>Color</h3>${toneButtons(tones, next.color, 'paint')}
      ${meetings(next)}
      ${old ? pageEnd(`data-scrap="${id}"`, button('Open chat', 'go', `data-channel="${id}"`)) : `<div class="ask foot">${button('Cancel', 'plain', 'data-back')}${button('Make group', 'go', 'form="draft"')}</div>`}`)
    if (!old) panel.querySelector<HTMLElement>('#cname')!.focus()
  }
  const call = (id: string) => {
    close()
    desk.leave()
    planner(false)
    if (game.room) game.leave()
    frame()
    game.gather(id)
    game.look(id)
  }

  const search = (text: string) => {
    seek = text
    crewDraw()
  }
  const toggleMember = (id: string) => {
    const draft = state.draft!
    draft.members = draft.members.includes(id) ? draft.members.filter((m) => m !== id) : [...draft.members, id]
    if (!draft.lead || !draft.members.includes(draft.lead)) draft.lead = draft.members[0] ?? null
    crewDraw()
  }
  const setLead = (id: string) => {
    state.draft!.lead = id
    crewDraw()
  }
  const meetIn = (style: ChannelStyle) => {
    state.draft!.style = style
    panel.querySelectorAll<HTMLElement>('[data-meet]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.meet === style)))
  }
  /** Saves the open settings. An empty name stays as it was. */
  const save = () => {
    const { draft } = state
    const old = channels.find((c) => c.id === draft?.id)
    const field = panel.querySelector<HTMLInputElement>('#cname')
    if (!draft || !old || !field) return
    const name = field.value.trim()
    flaw(field, name ? '' : 'Write a name.')
    state.lost = name ? '' : `The name stays ${old.name}. It cannot be empty.`
    const before = { ...old }
    const { color, style, lead } = draft
    const next = { ...old, color, style, lead, members: [...draft.members], name: name || old.name, about: panel.querySelector<HTMLInputElement>('#cabout')!.value.trim() }
    if (JSON.stringify(next) === JSON.stringify(before)) return
    Object.assign(old, next)
    retitle(old.name)
    panel.querySelector('.top')!.textContent = headcount(old)
    applySoon()
    line = line.then(() => saveChannel(next)).then(applySoon, (error: unknown) => {
      console.error('Could not save the channel', error)
      Object.assign(old, before)
      applySoon()
      tell('This could not be saved. Please try again.')
    })
  }
  const stored = () => line
  /** Makes the new channel. */
  const settle = (name: string) => {
    const draft = state.draft!
    const about = panel.querySelector<HTMLInputElement>('#cabout')!.value.trim()
    attempt(() => saveChannel({ ...draft, name, about }), ({ id }) => {
      close()
      apply()
      if (!now.plan.spots.has(id)) return tell(`${name} is ready, but the map has no free place. Make room in Layout.`)
      if (state.view === 'messages') {
        desk.show(id)
        return tell(`${name} is ready.${streetNote(id)}`)
      }
      if (game.room) game.leave()
      frame()
      game.look(id)
      game.gather(id)
      tell(`${name} is ready.${streetNote(id)}`)
    })
  }
  return { list, find, show, edit, remove, save, stored, settle, call, search, toggleMember, setLead, meetIn }
}
