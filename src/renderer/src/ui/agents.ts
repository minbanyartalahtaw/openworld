import { type AgentKind, type Look, limits } from '../../../shared/town'
import { readSkills } from '../state/shelf'
import { type Resident, blankAgent, channelsOf, dropAgents, freeSlot, limit, nameTaken, profileOf, residents, saveAgent, tones } from '../state/town'
import { bare, button, count, face, flaw, none, pageEnd, pic, safe, switchRow, toneButtons } from './html'
import { mindFields } from './mind'
import type { Shell } from './shell'
import { terminalFields } from './terminal'

const hats: [AgentKind, string][] = [['coordinator', 'Crown'], ['frontend', 'Beret'], ['logo', 'Pointed hat'], ['build', 'Helmet'], ['research', 'Explorer hat']]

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
  const looks = (r: Look) => `<h3>Look</h3><div class="hats">${hats.map(([kind, text]) => `<button aria-label="${text}" aria-pressed="${kind === r.kind}" data-hat="${kind}">${face({ ...r, kind })}</button>`).join('')}</div>
      <h3>Color</h3>${toneButtons(tones, r.color, 'paint')}`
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
    const wide = state.showing === `agent ${id}` && panel.querySelector('#looks')?.hasAttribute('hidden') === false
    open(`agent ${id}`, safe(r.name), `<span id="face">${face(r)}</span>`, `<p class="top">House ${r.slot + 1}. ${status(id)}</p>${fields(r)}
      <ul class="facts"><li><button data-looks aria-expanded="${wide}" aria-controls="looks"><b>Look and color</b><span><s style="--c:${r.color}"></s><i></i></span></button><div id="looks" ${wide ? '' : 'hidden'}>${looks(r)}</div></li>
      <li><button data-memories="${id}"><b>Memories</b><span>${memories(r)}</span></button></li><li><button data-skills="${id}"><b>Skills</b><span><i></i></span></button></li><li><button data-usage="${id}"><b>Usage</b><i></i></button></li><li><button data-by="${id}"><b>Files in the Library</b><i></i></button></li></ul>
      <h3>AI</h3>${mindFields(r.mind)}
      <h3>Terminal</h3>${terminalFields(r.terminal)}
      <h3>Rules</h3><ul class="set">${profileOf(r).switches.map(([text, on], i) => switchRow(text, on, `data-rule="${id}:${i}"`)).join('')}</ul>
      <ul class="facts"><li><button data-folder="${id}"><b>Open its folder on this computer</b><i></i></button></li><li><button data-fresh="${id}"><b>Forget our conversation</b><i></i></button></li></ul>
      <h3>Channels</h3>${mine.length ? `<ul class="facts">${mine.map((c) => `<li><button data-channel="${c.id}"><b>${safe(c.name)}</b><i></i></button></li>`).join('')}</ul>` : '<p>Not in a channel yet.</p>'}
      ${pageEnd(`data-fire="${id}"`, button('Talk', 'go', `data-talk="${id}"`))}`)
    state.born = { ...r }
    checkTerminal()
    countSkills(id)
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
      <h3>Terminal</h3>${terminalFields(next.terminal)}
      ${looks(next)}
      <div class="ask foot">${button('Cancel', 'plain', 'data-back')}${button('Create New Agent', 'go', 'form="agent"')}</div>`)
    state.born = next
    checkTerminal()
    panel.querySelector<HTMLElement>('#aname')!.focus()
  }
  const unfold = (opener: HTMLElement) => {
    const box = panel.querySelector<HTMLElement>('#looks')!
    box.hidden = !box.hidden
    opener.setAttribute('aria-expanded', String(!box.hidden))
    if (!box.hidden) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
  const restyle = () => {
    panel.querySelector<HTMLElement>('[data-looks] s')?.style.setProperty('--c', state.born!.color)
    panel.querySelector('#face')!.innerHTML = face(state.born!)
    panel.querySelectorAll<HTMLElement>('[data-hat]').forEach((b) => {
      const look = { ...state.born! }
      look.kind = b.dataset.hat as AgentKind
      b.innerHTML = face(look)
      b.setAttribute('aria-pressed', String(b.dataset.hat === state.born!.kind))
    })
  }
  /** Saves the open settings. A name or instructions that cannot be used stay as they were. */
  const save = () => {
    const { born } = state
    const r = residents.find((o) => o.id === born?.id)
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
    const { kind, color, mind, terminal } = born
    Object.assign(r, { kind, color, mind, terminal, name: why ? r.name : text, instructions: guide || r.instructions })
    retitle(r.name)
    if (seen() !== before) applySoon()
    stored()
  }
  const settle = (name: string, instructions: string) => {
    const draft = Object.assign(state.born!, { name, instructions })
    attempt(() => saveAgent(draft), (look) => {
      if (!look) return tell('The map has no free place for a new house. Make room in Layout.')
      close()
      apply()
      if (state.view === 'messages') desk.show(look.id)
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
  return { list, show, heard, create, remove, save, settle, unfold, restyle, wear, search }
}
