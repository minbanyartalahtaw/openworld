import { limits, pairOf } from '../../../shared/town'
import { activityLine, clockOf, readActivity } from '../state/records'
import { type Resident, addNote, channels, channelsOf, dropNote, mine, profileOf, residents, save, tones } from '../state/town'
import { statusText } from '../world/game'
import { style } from '../world/style'
import { mindFields } from './mind'
import { button, pic, safe, tick, toneButtons } from './html'
import type { Shell } from './shell'

const { signals } = style
const row = (text: string, on: boolean, attrs: string) => `<li><span>${text}</span><button class="switch" role="switch" aria-checked="${on}" aria-label="${text}" ${attrs}></button></li>`
const bars = (skills: [string, number][]) => skills.map(([t, v], i) => `<div class="bar" style="--v:${v}%;--c:${[signals.go, signals.info, signals.main][i % 3]}"><b>${safe(t)} ${v}%</b></div>`).join('')

/** What the things in a house open: notes, skills, tasks and settings. Also the list of buildings. */
export const makeHouse = ({ game, panel, state, open, badge, tell, attempt }: Shell) => {
  let word = ''

  const rows = () => {
    const list = game.places.filter((p) => !p.channel && p.name.toLowerCase().includes(word.trim().toLowerCase()))
    return list.map((p) => `<li class="agent" style="--team:${p.owner?.color ?? '#ffd45c'}">${badge(p)}<div><b>${safe(p.name)}</b><span>${p.owner ? `House ${p.number}. ${statusText[game.statusOf(p.owner.id)]}` : p.about}</span></div><span class="pair">${button('Show', 'info', `data-find="${p.id}"`)}${button('Go in', 'go', `data-enter="${p.id}"`)}</span></li>`).join('') || '<li>No building with that name.</li>'
  }
  const buildings = () => open('buildings', 'Buildings', pic('house'), `<p class="sum"><b class="chip ready">Your house and the Library</b><b class="chip make">${residents.length} agent ${residents.length === 1 ? 'house' : 'houses'}</b><b class="chip later">${game.town.free} free places</b></p>${residents.length ? `<input class="field" id="search" aria-label="Search buildings" placeholder="Search buildings" value="${safe(word)}">` : ''}<ul class="places">${rows()}</ul>`, 'To add an agent and a house, use the Agents button.')

  const search = (text: string) => {
    word = text
    panel.querySelector('.places')!.innerHTML = rows()
  }

  const shelves = {
    notes: { title: 'Study', icon: 'page', about: 'Your own private notes. Files your agents make are in the Library.', empty: 'No notes yet. Write your first note.', hint: 'Something to keep' },
    skills: { title: 'My skills', icon: 'star', about: 'Things your agents should learn to do. Agents cannot use them yet.', empty: 'No skills yet.', hint: 'Write a short summary' },
    tasks: { title: 'My tasks', icon: 'check', about: 'Your own list of things to do.', empty: 'No tasks yet.', hint: 'Something to do' }
  }
  const shelfPanel = (name: Shelf) => {
    const { title, icon, about, empty, hint } = shelves[name]
    const remove = (i: number, text: string) => `<button class="btn stop x" aria-label="Remove ${safe(text)}" data-remove="${name}:${i}">✕</button>`
    const items = name === 'tasks' ? mine.tasks.map(([t, done], i) => tick(safe(t), done, `data-mine="${i}"`).replace('</li>', () => `${remove(i, t)}</li>`)) : (name === 'notes' ? mine.notes.map((n) => n.text) : mine[name]).map((t, i) => `<li><span>${safe(t)}</span>${remove(i, t)}</li>`)
    open(name, title, pic(icon), `<p>${about}</p><ul class="notes gap">${items.join('') || `<li>${empty}</li>`}</ul>
      <form class="${name === 'notes' ? 'stack' : 'send'}" data-form="shelf" data-shelf="${name}">${name === 'notes' ? `<label for="shelf">New note</label><textarea class="field" id="shelf" maxlength="${limits.note}" rows="4" placeholder="${hint}"></textarea><div class="ask">${button('Open the Library', 'info', 'type="button" data-open="library"')}${button('Save note', 'go')}</div>` : `<input class="field" id="shelf" maxlength="${limits.line}" aria-label="${title}: add" placeholder="${hint}">${button('Add', 'go')}`}</form>`)
  }
  const addTo = (name: Shelf, text: string) => {
    const field = () => panel.querySelector<HTMLElement>('#shelf')
    if (!text) return field()?.focus()
    if (name === 'notes') return attempt(() => addNote('me', text), () => {
      shelfPanel(name)
      field()?.focus()
    })
    if (name === 'tasks') mine.tasks.push([text, false])
    else mine.skills.push(text)
    save()
    shelfPanel(name)
    field()?.focus()
  }
  const removeFrom = (name: Shelf, at: number) => {
    if (name === 'notes') return attempt(() => dropNote('me', mine.notes[at].id), (undo) => {
      shelfPanel(name)
      tell('Removed.', undo)
    })
    const list = mine[name] as unknown[]
    const [gone] = list.splice(at, 1)
    save()
    shelfPanel(name)
    tell('Removed.', () => Promise.resolve(list.splice(at, 0, gone).length + 1))
  }

  /** The last things an agent did with others, in its board room. */
  const activity = (agent: Resident) => readActivity(agent.id).then((list) => {
    const box = state.showing === 'tasks' && panel.querySelector('#activity')
    if (!box) return
    box.innerHTML = list.map((one) => {
      const channel = channels.find((c) => c.name === one.channel)
      const place = channel ? `data-channel="${channel.id}"` : one.other && !one.channel && residents.some((r) => r.id === one.other!.id) ? `data-pair="${pairOf(agent.id, one.other.id).id}"` : ''
      const text = `<span>${safe(activityLine(one))}</span><time>${clockOf(one.at)}</time>`
      return `<li>${place ? `<button class="did" title="Read what was said" ${place}>${text}</button>` : `<p class="did">${text}</p>`}</li>`
    }).join('') || '<li>Nothing yet. When this agent works with others, you see it here.</li>'
  }).catch((error: unknown) => console.error('No activity', error))

  /** Opens a thing in an agent's house. Anything unknown opens its settings. */
  const agentThing = (agent: Resident, what: string) => {
    const who = safe(agent.name)
    const own = profileOf(agent)
    if (what === 'memory') return open('memory', `${who}: memory`, pic('book'), `<ul class="notes">${own.memory.map((m, i) => `<li><span>${safe(m.text)}</span><button class="btn stop x" aria-label="Forget this" data-forget="${i}">✕</button></li>`).join('') || '<li>Nothing saved yet.</li>'}</ul><form class="send" data-form="memory"><input class="field" aria-label="New memory" maxlength="${limits.note}" placeholder="Something to remember"><button class="btn go"><span>Save</span></button></form>`)
    if (what === 'skills') return open('skills', `${who}: skills`, pic('star'), bars(own.skills) || '<p>No skills yet.</p>')
    if (what === 'tasks') {
      open('tasks', `${who}: tasks`, pic('check'), `<ul class="notes">${own.tasks.map(([t, done], i) => tick(safe(t), done, `data-task="${agent.id}:${i}"`)).join('') || '<li>No tasks yet.</li>'}</ul><h3>Last activity</h3><ul class="notes" id="activity"><li>Looking…</li></ul>`)
      return void activity(agent)
    }
    if (what === 'routines') return open('routines', `${who}: routines`, pic('alert'), `<ul class="notes">${own.routines.map(([when, t]) => `<li><span><b>${safe(when)}</b><br>${safe(t)}</span></li>`).join('') || '<li>No routines yet.</li>'}</ul>`)
    return open('settings', `${who}: settings`, pic('gear'), `<form class="stack" data-form="name"><label for="name">Name</label><input class="field" id="name" maxlength="${limits.name}" required value="${who}"><label for="guide">Instructions</label><textarea class="field" id="guide" maxlength="${limits.instructions}" rows="5" required>${safe(agent.instructions)}</textarea><div class="ask">${button('Save', 'go')}</div></form>
      <h3>AI</h3>${mindFields(agent.mind)}
      <h3>Color of the house and clothes</h3>${toneButtons(tones, agent.color, 'tone')}
      <h3>Rules</h3><ul class="set">${own.switches.map(([t, on], i) => row(t, on, `data-rule="${i}"`)).join('')}</ul>
      <h3>Channels</h3><div class="wrap">${channelsOf(agent.id).map((c) => button(safe(c.name), 'info', `data-channel="${c.id}"`)).join('') || '<p>Not in a channel yet.</p>'}</div>
      <h3>Conversation</h3><p>You and ${who} have one conversation that goes on. Older parts are summed up when it gets long.</p><div class="ask">${button('Forget our conversation', 'plain', `data-fresh="${agent.id}"`)}</div>
      <h3>Folder</h3><p>Everything ${who} owns is in one folder on this computer.</p><div class="ask">${button('Open agent folder', 'info', 'data-folder')}</div>
      <h3>Delete</h3>${button('Delete this agent', 'stop', 'data-open="delete"', 'bin')}`)
  }
  const settings = () => {
    open('settings', 'My house', pic('gear'), `<h3>Color of my house</h3>${toneButtons([...tones, '#3f6fe0'], mine.color, 'tone')}<h3>AI</h3><p>Which model your agents use, how much they think, how many work at once, and how you are signed in.</p><div class="ask">${button('Open AI settings', 'info', 'data-open="ai"', 'star')}</div><h3>My town</h3><p>Move houses, draw streets, plant trees, or clear the map and start clean.</p><div class="ask">${button('Open Layout', 'info', 'data-open="layout"', 'layout')}</div>`)
  }
  return { buildings, search, shelfPanel, addTo, removeFrom, agentThing, settings }
}
export type Shelf = 'notes' | 'skills' | 'tasks'
