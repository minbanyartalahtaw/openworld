import { type AgentKind, type Look, limits } from '../../../shared/town'
import { readFill } from '../state/live'
import { readSkills } from '../state/shelf'
import { dropPhoto, photoOf, savePhoto } from '../state/photos'
import { type Resident, blankAgent, channelsOf, dropAgents, freeSlot, limit, nameTaken, profileOf, residents, saveAgent, streetNote, tones } from '../state/town'
import { figureOf, houseOf } from './icons'
import { bare, button, count, face, figurine, flaw, none, pageEnd, pic, safe, switchRow, toneButtons, toneName } from './html'
import { contextRow, drawContext, drawLeft } from './left'
import { wardrobe, wearOf } from './looks'
import { mindFields } from './mind'
import type { Shell } from './shell'
import { browserFields } from './surf'
import { terminalFields } from './terminal'

const cameraIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5q0-2 2-2h2.6L9.2 4h5.6l1.6 2.5H19q2 0 2 2V18q0 2-2 2H5q-2 0-2-2z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.6" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>'
const crossIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>'

/** The agent list, the page with everything about one agent, and creating and deleting agents. */
export const makeAgents = ({ game, panel, state, desk, open, close, keep, applySoon, stored, retitle, frame, apply, tell, ask, attempt, status }: Shell, checkTerminal: () => void) => {
  let word = ''

  const drop = (ids: string[], text: string) => attempt(() => dropAgents(ids), (undo) => {
    const owner = game.room?.place.owner
    if (owner && ids.includes(owner.id)) game.leave()
    apply()
    tell(text, undo)
  })
  const remove = (agent: Look) => {
    const { memory, tasks } = profileOf(agent)
    const mine = channelsOf(agent.id).map((c) => safe(c.name))
    const who = safe(agent.name)
    const loss = (n: number, one: string, many: string) => (n ? `<li>${count(n, one, many)}</li>` : '')
    ask(`Delete ${who}?`, `<p>The house and the agent go together. You lose:</p><ul class="losses"><li>The house of ${who}</li>${loss(memory.length, 'saved memory', 'saved memories')}${loss(tasks.length, 'task', 'tasks')}${mine.length ? `<li>The seat in ${mine.join(', ')}</li>` : ''}</ul><p>Only grass stays there. Other houses do not move.</p>`, 'Delete', () => drop([agent.id], `${agent.name} was deleted.`))
  }
  const rows = () => residents.filter((r) => r.name.toLowerCase().includes(word.trim().toLowerCase())).sort((a, b) => a.slot - b.slot).map((r) => `<li class="agent" style="--team:${r.color}"><button class="about" data-talk="${r.id}" aria-label="Talk to ${safe(r.name)}">${face(r)}<div><b>${safe(r.name)}</b><span>House ${r.slot + 1}. ${status(r.id)}</span></div></button></li>`).join('') || none('No agent with that name.')
  const list = () => {
    const full = residents.length >= limit
    word = ''
    const create = button('Create New Agent', 'main', `data-shape="" ${full ? 'disabled' : ''}`, 'agent')
    if (!residents.length) return open('agents', 'Agents', pic('agent'), bare(pic('agent'), 'No agents yet', 'An agent is a helper with a name, instructions and its own house in your town.', create))
    open('agents', 'Agents', pic('agent'), `<input class="field" id="search" aria-label="Search agents" placeholder="Search agents"><ul class="places tall">${rows()}</ul>${full ? `<p class="no full">The town is full: ${limit} of ${limit} agents. Delete one to make room.</p>` : ''}<div class="ask foot">${create}</div>`)
  }
  const looks = (r: Resident) => `<h3>Look</h3><div class="hats">${wardrobe(r.kind).map((kind) => `<button type="button" aria-pressed="${kind === r.kind}" data-hat="${kind}">${figurine({ ...r, kind })}<b>${wearOf(kind).name}</b><span>${wearOf(kind).carries}</span></button>`).join('')}</div>
      <h3>Color <span id="tone">${toneName(r.color)}</span></h3>${toneButtons(tones, r.color, 'paint')}`
  const more = '<ul class="facts"><li><button data-open="shop"><b>Get more in the Shop</b><i></i></button></li></ul>'
  const scene = (r: Look) => `<figure><img src="${figureOf(r)}" alt="" draggable="false"><figcaption>In town</figcaption></figure><figure><img src="${houseOf(r)}" alt="" draggable="false"><figcaption>Its house</figcaption></figure>`
  const appearance = (id: string) => {
    const r = residents.find((o) => o.id === id)
    if (!r) return
    const who = safe(r.name)
    open(`look ${id}`, `${who}: appearance`, `<span id="face">${figurine(r)}</span>`, `<div class="scene">${scene(r)}</div><p>The look decides what ${who} wears and carries, and the shape of its house. The color is used for both.</p>${looks(r)}${more}`)
    state.born = { ...r }
  }
  const fields = (r: Resident) => `<form id="agent" class="stack" data-form="agent"><label for="aname">Name</label><input class="field" id="aname" maxlength="${limits.name}" required value="${safe(r.name)}" placeholder="Garden Helper"><label for="aguide">Instructions</label><p id="ahelp">What should this agent do, and how?</p><textarea class="field" id="aguide" aria-describedby="ahelp" maxlength="${limits.instructions}" rows="6" required placeholder="You help me plan the garden. Keep answers short. Ask me before you buy anything.">${safe(r.instructions)}</textarea></form>`
  const photoRow = (r: Look) => {
    const name = photoOf(r.id) ? 'Change photo' : 'Upload photo'
    return `<div class="portrait" style="--team:${r.color}"><button type="button" data-shot="${r.id}" aria-label="${name}" title="${name}">${face(r)}${cameraIcon}</button>${photoOf(r.id) ? `<button type="button" class="off" data-unshot="${r.id}" aria-label="Remove photo" title="Remove photo">${crossIcon}</button>` : ''}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp" data-photo-of="${r.id}" aria-label="Photo" hidden></div>`
  }
  const memories = (r: Look) => `${profileOf(r).memory.length || ''}<i></i>`
  const countSkills = (id: string) => void readSkills(id).then((list) => {
    const box = panel.querySelector(`[data-skills="${id}"] span`)
    if (box) box.innerHTML = `${list.filter((s) => s.on).length || ''}<i></i>`
  }).catch((error: unknown) => console.error('No skills', error))
  const show = (id: string) => {
    const r = residents.find((o) => o.id === id)
    if (!r) return
    const mine = channelsOf(id)
    open(`agent ${id}`, safe(r.name), '', `${photoRow(r)}${fields(r)}
      <ul class="facts"><li><button data-looks="${id}"><b>Appearance</b><span>${wearOf(r.kind).name}<s style="--c:${r.color}"></s><i></i></span></button></li>
      <li><button data-memories="${id}"><b>Memories</b><span>${memories(r)}</span></button></li><li><button data-skills="${id}"><b>Skills</b><span><i></i></span></button></li><li><button data-usage="${id}"><b>Usage</b><i></i></button></li><li><button data-by="${id}"><b>Files in the Library</b><i></i></button></li></ul>
      <h3>AI</h3>${mindFields(r.mind)}${contextRow(id)}
      ${terminalFields(r.terminal)}
      ${browserFields(r)}<ul class="facts wipe"><li><button data-wipe="${id}"><b>Clear its browser</b><i></i></button></li></ul>
      <h3>Rules</h3><ul class="set">${profileOf(r).switches.map(([text, on], i) => switchRow(text, on, `data-rule="${id}:${i}"`)).join('')}</ul>
      <ul class="facts"><li><button data-folder="${id}"><b>Open its folder on this computer</b><i></i></button></li><li><button data-fresh="${id}"><b>Forget our conversation</b><i></i></button></li></ul>
      <h3>Groups</h3>${mine.length ? `<ul class="facts">${mine.map((c) => `<li><button data-channel="${c.id}"><b>${safe(c.name)}</b><i></i></button></li>`).join('')}</ul>` : '<p>Not in a group yet.</p>'}
      ${pageEnd(`data-fire="${id}"`, button('Talk', 'go', `data-talk="${id}"`))}`)
    state.born = { ...r }
    checkTerminal()
    countSkills(id)
    readFill(id).then(() => drawContext(id)).catch((error: unknown) => console.error('No context window', error))
  }
  const heard = (id: string) => {
    if (state.showing !== `agent ${id}`) return
    keep()
    if (!state.lost && !panel.querySelector('#agent')!.contains(document.activeElement)) return show(id)
    const r = residents.find((o) => o.id === id)
    const box = panel.querySelector('[data-memories] span')
    if (r && box) box.innerHTML = memories(r)
    countSkills(id)
  }
  const reshoot = (id: string) => {
    apply()
    const r = residents.find((o) => o.id === id)
    if (!r || state.showing !== `agent ${id}`) return
    panel.querySelector('.portrait')!.outerHTML = photoRow(r)
    panel.querySelector<HTMLElement>('[data-shot]')!.focus()
  }
  const shoot = (field: HTMLInputElement) => {
    const [id, file] = [field.dataset.photoOf!, field.files?.[0]]
    field.value = ''
    if (!file) return
    if (file.size > limits.file) return tell(`This photo is too large. It can have ${limits.file / 1_000_000} MB at most.`)
    attempt(() => savePhoto(id, file), (done) => (done ? reshoot(id) : tell('This file is not a photo the app can open. Try a PNG or JPG.')))
  }
  const press = ({ shot, unshot }: DOMStringMap) => {
    if (shot) panel.querySelector<HTMLInputElement>('[data-photo-of]')!.click()
    else if (unshot) attempt(() => dropPhoto(unshot), () => reshoot(unshot))
    return Boolean(shot ?? unshot)
  }
  const create = (slot = freeSlot()) => {
    if (slot === undefined) return list()
    const next = blankAgent(slot)
    open('shape', 'Create New Agent', `<span id="face">${face(next)}</span>`, `${fields(next)}
      <h3>AI</h3>${mindFields(next.mind)}
      ${terminalFields(next.terminal)}
      ${browserFields(next)}
      ${looks(next)}
      <div class="ask foot">${button('Cancel', 'plain', 'data-back')}${button('Create New Agent', 'go', 'form="agent"')}</div>`)
    state.born = next
    checkTerminal()
    panel.querySelector<HTMLElement>('#aname')!.focus()
  }
  const restyle = () => {
    const view = panel.querySelector('.scene')
    if (view) view.innerHTML = scene(state.born!)
    panel.querySelector('#face')!.innerHTML = figurine(state.born!)
    panel.querySelector('#tone')!.textContent = toneName(state.born!.color)
    panel.querySelectorAll<HTMLElement>('[data-hat]').forEach((b) => {
      const look = { ...state.born! }
      look.kind = b.dataset.hat as AgentKind
      b.querySelector('img')!.outerHTML = figurine(look)
      b.setAttribute('aria-pressed', String(b.dataset.hat === state.born!.kind))
    })
  }
  /** Saves the open settings. A name or instructions that cannot be used stay as they were. */
  const save = () => {
    const { born } = state
    const r = residents.find((o) => o.id === born?.id)
    if (born && r && state.showing === `look ${r.id}`) {
      if (r.kind === born.kind && r.color === born.color) return
      Object.assign(r, { kind: born.kind, color: born.color })
      applySoon()
      return stored()
    }
    const field = panel.querySelector<HTMLInputElement>('#aname')
    const area = panel.querySelector<HTMLTextAreaElement>('#aguide')
    if (!born || !r || !field || !area) return
    const [text, guide] = [field.value.trim(), area.value.trim()]
    const why = !text ? 'Write a name.' : nameTaken(text, r.id) ? 'Another agent has this name.' : ''
    const gap = guide ? '' : 'Write what this agent should do.'
    flaw(field, why)
    flaw(area, gap)
    state.lost = why ? `The name stays ${r.name}. ${text ? why : 'It cannot be empty.'}` : gap && 'The instructions stay as they were. They cannot be empty.'
    const seen = () => JSON.stringify([r.name, r.instructions, r.kind, r.color, r.mind])
    const before = seen()
    const { kind, color, mind, terminal, browser } = born
    Object.assign(r, { kind, color, mind, terminal, browser, name: why ? r.name : text, instructions: guide || r.instructions })
    retitle(r.name)
    if (seen() !== before) applySoon()
    drawLeft()
    stored()
  }
  const settle = (name: string, instructions: string, talk: (id: string) => void) => {
    const asked = state.trail.at(-1)?.page === 'manual'
    const draft = Object.assign(state.born!, { name, instructions })
    attempt(() => saveAgent(draft), (look) => {
      if (!look) return tell('The map has no free place for a new house. Make room in Layout.')
      close()
      apply()
      if (asked) talk(look.id)
      else if (state.view === 'messages') desk.show(look.id)
      else if (!game.designing) {
        if (game.room) game.leave()
        frame()
        game.look(`home-${look.id}`)
        game.select({ kind: 'place', id: `home-${look.id}` })
      }
      tell(`${name} moved in at house ${look.slot + 1}.${streetNote(`h${look.slot}`)}`)
    })
  }
  const search = (text: string) => {
    word = text
    panel.querySelector('.places')!.innerHTML = rows()
  }
  const wear = (hat: AgentKind) => {
    state.born!.kind = hat
    restyle()
  }
  return { list, show, heard, create, remove, save, settle, appearance, restyle, wear, search, shoot, press }
}
