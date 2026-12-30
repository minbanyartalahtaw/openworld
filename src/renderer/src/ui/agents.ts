import { goods, pricedNames } from '../../../shared/shop'
import { type AgentKind, type Beside, type Look, limits } from '../../../shared/town'
import { readFill } from '../state/live'
import { mayUse } from '../state/purse'
import { readSkills } from '../state/shelf'
import { type Resident, blankAgent, channelsOf, dropAgents, freeSlot, limit, nameTaken, profileOf, residents, saveAgent, tones } from '../state/town'
import { besideOf, figureOf, houseOf, itemOf } from './icons'
import { bare, button, count, face, flaw, none, pageEnd, pic, safe, switchRow, toneButtons, toneName } from './html'
import { contextRow, drawContext, drawLeft } from './left'
import { mindFields } from './mind'
import type { Shell } from './shell'
import { browserFields } from './surf'
import { terminalFields } from './terminal'

const hats: [AgentKind, string, string][] = [['coordinator', 'Crown', 'Banner'], ['frontend', 'Beret', 'Paintbrush'], ['logo', 'Pointed hat', 'Pencil'], ['build', 'Helmet', 'Hammer'], ['research', 'Explorer hat', 'Magnifying glass']]
const items: [Beside, string][] = [['banner', 'Banner'], ['brush', 'Paintbrush'], ['pencil', 'Pencil'], ['hammer', 'Hammer'], ['lens', 'Magnifying glass'], ...pricedNames.map((item): [Beside, string] => [item, goods[item].name]), ['none', 'Nothing']]
const itemPic = (r: Look, item: Beside) => item === 'none' ? '<i></i>' : `<img src="${itemOf({ ...r, beside: item })}" alt="" draggable="false">`
const hatName = (r: Look) => hats.find(([kind]) => kind === r.kind)?.[1] ?? ''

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
  const looks = (r: Look) => `<h3>Look</h3><div class="hats">${hats.map(([kind, text, tool]) => `<button type="button" aria-pressed="${kind === r.kind}" data-hat="${kind}">${face({ ...r, kind })}<b>${text}</b><span>${tool}</span></button>`).join('')}</div>
      <h3>Color <span id="tone">${toneName(r.color)}</span></h3>${toneButtons(tones, r.color, 'paint')}
      <h3>Beside the house</h3><div class="hats items">${items.filter(([item]) => mayUse(item) || item === besideOf(r)).map(([item, text]) => `<button type="button" aria-pressed="${item === besideOf(r)}" data-item="${item}">${itemPic(r, item)}<b>${text}</b></button>`).join('')}</div>`
  const more = '<ul class="facts"><li><button data-open="shop"><b>Get more in the Shop</b><i></i></button></li></ul>'
  const scene = (r: Look) => `<figure><img src="${figureOf(r)}" alt="" draggable="false"><figcaption>In town</figcaption></figure><figure><img src="${houseOf(r)}" alt="" draggable="false"><figcaption>Its house</figcaption></figure>`
  const appearance = (id: string) => {
    const r = residents.find((o) => o.id === id)
    if (!r) return
    const who = safe(r.name)
    open(`look ${id}`, `${who}: appearance`, `<span id="face">${face(r)}</span>`, `<div class="scene">${scene(r)}</div><p>The look decides what ${who} wears and carries, and the shape of its house. The color is used for both.</p>${looks(r)}${more}`)
    state.born = { ...r }
  }
  const fields = (r: Resident) => `<form id="agent" class="stack" data-form="agent"><label for="aname">Name</label><input class="field" id="aname" maxlength="${limits.name}" required value="${safe(r.name)}" placeholder="Garden Helper"><label for="aguide">Instructions</label><p id="ahelp">What should this agent do, and how?</p><textarea class="field" id="aguide" aria-describedby="ahelp" maxlength="${limits.instructions}" rows="6" required placeholder="You help me plan the garden. Keep answers short. Ask me before you buy anything.">${safe(r.instructions)}</textarea></form>`
  const memories = (r: Look) => `${profileOf(r).memory.length || ''}<i></i>`
  const countSkills = (id: string) => void readSkills(id).then((list) => {
    const box = panel.querySelector(`[data-skills="${id}"] span`)
    if (box) box.innerHTML = `${list.filter((s) => s.on).length || ''}<i></i>`
  }).catch((error: unknown) => console.error('No skills', error))
  const show = (id: string) => {
    const r = residents.find((o) => o.id === id)
    if (!r) return
    const mine = channelsOf(id)
    open(`agent ${id}`, safe(r.name), `<span id="face">${face(r)}</span>`, `<p class="top">House ${r.slot + 1}. ${status(id)}</p>${fields(r)}
      <ul class="facts"><li><button data-looks="${id}"><b>Appearance</b><span>${hatName(r)}<s style="--c:${r.color}"></s><i></i></span></button></li>
      <li><button data-memories="${id}"><b>Memories</b><span>${memories(r)}</span></button></li><li><button data-skills="${id}"><b>Skills</b><span><i></i></span></button></li><li><button data-usage="${id}"><b>Usage</b><i></i></button></li><li><button data-by="${id}"><b>Files in the Library</b><i></i></button></li></ul>
      <h3>AI</h3>${mindFields(r.mind)}${contextRow(id)}
      ${terminalFields(r.terminal)}
      ${browserFields(r)}<ul class="facts wipe"><li><button data-wipe="${id}"><b>Clear its browser</b><i></i></button></li></ul>
      <h3>Rules</h3><ul class="set">${profileOf(r).switches.map(([text, on], i) => switchRow(text, on, `data-rule="${id}:${i}"`)).join('')}</ul>
      <ul class="facts"><li><button data-folder="${id}"><b>Open its folder on this computer</b><i></i></button></li><li><button data-fresh="${id}"><b>Forget our conversation</b><i></i></button></li></ul>
      <h3>Channels</h3>${mine.length ? `<ul class="facts">${mine.map((c) => `<li><button data-channel="${c.id}"><b>${safe(c.name)}</b><i></i></button></li>`).join('')}</ul>` : '<p>Not in a channel yet.</p>'}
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
    panel.querySelector('#face')!.innerHTML = face(state.born!)
    panel.querySelector('#tone')!.textContent = toneName(state.born!.color)
    panel.querySelectorAll<HTMLElement>('[data-hat]').forEach((b) => {
      const look = { ...state.born! }
      look.kind = b.dataset.hat as AgentKind
      b.querySelector('img')!.outerHTML = face(look)
      b.setAttribute('aria-pressed', String(b.dataset.hat === state.born!.kind))
    })
    panel.querySelectorAll<HTMLElement>('[data-item]').forEach((b) => {
      const item = b.dataset.item as Beside
      b.firstElementChild!.outerHTML = itemPic(state.born!, item)
      b.setAttribute('aria-pressed', String(item === besideOf(state.born!)))
    })
  }
  /** Saves the open settings. A name or instructions that cannot be used stay as they were. */
  const save = () => {
    const { born } = state
    const r = residents.find((o) => o.id === born?.id)
    if (born && r && state.showing === `look ${r.id}`) {
      if (r.kind === born.kind && r.color === born.color && r.beside === born.beside) return
      Object.assign(r, { kind: born.kind, color: born.color, beside: born.beside })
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
      tell(`${name} moved in at house ${look.slot + 1}.`)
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
  const place = (item: Beside) => {
    const born = state.born!
    born.beside = item === besideOf({ ...born, beside: null }) ? null : item
    restyle()
  }
  return { list, show, heard, create, remove, save, settle, appearance, restyle, wear, place, search }
}
