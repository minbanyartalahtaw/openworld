import { limits, pairOf } from '../../../shared/town'
import { activityLine, clockOf, readActivity } from '../state/records'
import { type Resident, channels, channelsOf, mine, profileOf, residents, save, tones } from '../state/town'
import { statusText } from '../world/game'
import { mindFields } from './mind'
import { button, pic, safe, tick, toneButtons } from './html'
import type { Shell } from './shell'

const row = (text: string, on: boolean, attrs: string) => `<li><span>${text}</span><button class="switch" role="switch" aria-checked="${on}" aria-label="${text}" ${attrs}></button></li>`

/** What the things in a house open: tasks and settings. Also the list of buildings. */
export const makeHouse = ({ game, panel, state, open, badge, tell }: Shell) => {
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

  /** Your own list of things to do. */
  const tasks = () => {
    const remove = (i: number, text: string) => `<button class="btn stop x" aria-label="Remove ${safe(text)}" data-remove="${i}">✕</button>`
    open('tasks', 'My tasks', pic('check'), `<p>Your own list of things to do.</p><ul class="notes gap">${mine.tasks.map(([t, done], i) => tick(safe(t), done, `data-mine="${i}"`).replace('</li>', () => `${remove(i, t)}</li>`)).join('') || '<li>No tasks yet.</li>'}</ul>
      <form class="send" data-form="task"><input class="field" id="task" maxlength="${limits.line}" aria-label="Add a task" placeholder="Something to do">${button('Add', 'go')}</form>`)
  }
  const addTask = (text: string) => {
    if (text) {
      mine.tasks.push([text, false])
      save()
      tasks()
    }
    panel.querySelector<HTMLElement>('#task')?.focus()
  }
  const removeTask = (at: number) => {
    const [gone] = mine.tasks.splice(at, 1)
    save()
    tasks()
    tell('Removed.', () => Promise.resolve(mine.tasks.splice(at, 0, gone).length + 1))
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
  return { buildings, search, tasks, addTask, removeTask, agentThing, settings }
}
