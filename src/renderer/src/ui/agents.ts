import { type AgentKind, type Look, limits } from '../../../shared/town'
import { files } from '../state/files'
import { statusOf } from '../state/live'
import { blankAgent, channelsOf, dropAgents, freeSlot, limit, profileOf, residents, saveAgent, tones } from '../state/town'
import { describe } from '../state/mind'
import { readUsage, sumLine } from '../state/records'
import { button, count, face, pic, safe, toneButtons } from './html'
import { mindFields } from './mind'
import type { Shell } from './shell'

const hats: [AgentKind, string][] = [['coordinator', 'Crown'], ['frontend', 'Beret'], ['logo', 'Pointed hat'], ['build', 'Helmet'], ['research', 'Explorer hat']]

/** The agent list, one agent's page, and creating, editing and deleting agents. */
export const makeAgents = ({ game, panel, state, open, close, frame, apply, tell, ask, attempt }: Shell) => {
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
  const rows = () => residents.filter((r) => r.name.toLowerCase().includes(word.trim().toLowerCase())).sort((a, b) => a.slot - b.slot).map((r) => `<li class="agent" style="--team:${r.color}">${face(r)}<div><b>${safe(r.name)}</b><span>House ${r.slot + 1}. ${statusOf(r.id)}</span></div><span class="pair">${button('Show', 'info', `data-find="home-${r.id}"`)}${button('Open', 'go', `data-agent="${r.id}"`)}</span></li>`).join('') || `<li>${residents.length ? 'No agent with that name.' : 'No agents yet. Create the first one below.'}</li>`
  const list = () => {
    const full = residents.length >= limit
    word = ''
    open('agents', 'Agents', pic('group'), `<p>Every agent has a name, instructions and a house in town.</p>${residents.length ? '<input class="field gap" id="search" aria-label="Search agents" placeholder="Search agents">' : ''}<ul class="places tall">${rows()}</ul>${full ? `<p class="no full">The town is full: ${limit} of ${limit} agents. Delete one to make room.</p>` : ''}<div class="ask">${button('Create New Agent', 'main', `data-shape="" ${full ? 'disabled' : ''}`, 'group')}</div>`)
  }
  const show = (id: string) => {
    const r = residents.find((o) => o.id === id)
    if (!r) return
    open(`agent ${id}`, safe(r.name), face(r), `<p>House ${r.slot + 1}. ${safe(r.trait)}. Uses ${safe(describe(r.mind))}.</p><h3>Instructions</h3><div class="brief" tabindex="0">${safe(r.instructions) || 'No instructions yet.'}</div>
      <h3>Channels</h3><div class="wrap">${channelsOf(id).map((c) => button(safe(c.name), 'info', `data-channel="${c.id}"`)).join('') || '<p>Not in a channel yet.</p>'}</div>
      <h3>Used so far</h3><p id="used">Counting…</p>
      <h3>Files</h3>${files().some((f) => f.who === id) ? button('See files in the Library', 'info', `data-by="${id}"`) : '<p>Open the agent’s folder from Settings in its house.</p>'}
      <div class="ask">${button('Talk', 'go', `data-talk="${id}"`)}${button('Go in', 'main', `data-enter="home-${id}"`)}${button('Edit', 'info', `data-shape="${id}"`)}${button('Delete', 'stop', `data-fire="${id}"`)}</div>`)
    readUsage().then(({ agents }) => {
      const line = state.showing === `agent ${id}` && panel.querySelector('#used')
      if (line) line.textContent = `${sumLine(agents[id] ?? { answers: 0, tokens: 0, usd: 0 })}.`
    }).catch((error: unknown) => console.error('No usage', error))
  }
  const edit = (id: string, slot = freeSlot()) => {
    const old = residents.find((r) => r.id === id)
    const next = old ? { ...old } : slot === undefined ? null : blankAgent(slot)
    if (!next) return list()
    open('shape', old ? `Edit ${safe(old.name)}` : 'Create New Agent', `<span id="face">${face(next)}</span>`, `<form id="agent" class="stack" data-form="agent"><label for="aname">Name</label><input class="field" id="aname" maxlength="${limits.name}" required value="${safe(next.name)}" placeholder="Garden Helper"><label for="aguide">Instructions</label><p id="ahelp">What should this agent do, and how?</p><textarea class="field" id="aguide" aria-describedby="ahelp" maxlength="${limits.instructions}" rows="6" required placeholder="You help me plan the garden. Keep answers short. Ask me before you buy anything.">${safe(next.instructions)}</textarea></form>
      <h3>Look</h3><div class="hats">${hats.map(([kind, text]) => `<button aria-label="${text}" aria-pressed="${kind === next.kind}" data-hat="${kind}">${face({ ...next, kind })}</button>`).join('')}</div>
      <h3>Color</h3>${toneButtons(tones, next.color, 'paint')}
      <h3>AI</h3>${mindFields(next.mind)}
      <div class="ask">${button('Cancel', 'plain', old ? `data-agent="${id}"` : game.designing ? 'data-close' : 'data-open="agents"')}${button(old ? 'Save' : 'Create New Agent', 'go', 'form="agent"')}</div>`, old ? '' : 'The agent gets a house in town.')
    state.born = next
    if (!old) panel.querySelector<HTMLElement>('#aname')!.focus()
  }
  const restyle = () => {
    panel.querySelector('#face')!.innerHTML = face(state.born!)
    panel.querySelectorAll<HTMLElement>('[data-hat]').forEach((b) => {
      const look = { ...state.born! }
      look.kind = b.dataset.hat as AgentKind
      b.innerHTML = face(look)
      b.setAttribute('aria-pressed', String(b.dataset.hat === state.born!.kind))
    })
  }
  const settle = (name: string, instructions: string) => {
    const draft = Object.assign(state.born!, { name, instructions })
    attempt(() => saveAgent(draft), (look) => {
      if (!look) return tell('The map has no free place for a new house. Make room in Layout.')
      if (draft.id) {
        state.born = null
        apply()
        return show(look.id)
      }
      close()
      apply()
      if (!game.designing) {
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
  return { list, show, edit, remove, settle, restyle, wear, search }
}
