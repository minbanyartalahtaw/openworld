import { limits, pairOf } from '../../../shared/town'
import { brains, nameOfModel } from '../state/mind'
import { activityLine, clockOf, readActivity } from '../state/records'
import { type Resident, channels, mine, profileOf, residents, save, tones } from '../state/town'
import { button, count, none, pic, safe, tick, toneButtons } from './html'
import type { Shell } from './shell'

/** What the things in a house open: tasks and settings. Also the list of buildings. */
export const makeHouse = ({ game, panel, state, open, badge, tell, status }: Shell) => {
  let word = ''

  const rows = () => {
    const list = game.places.filter((p) => !p.channel && p.name.toLowerCase().includes(word.trim().toLowerCase()))
    return list.map((p) => `<li class="agent" style="--team:${p.owner?.color ?? '#ffd45c'}">${badge(p)}<div><b>${safe(p.name)}</b><span>${p.owner ? `House ${p.number}. ${status(p.owner.id)}` : p.about}</span></div><span class="pair">${button('Show', 'info', `data-find="${p.id}"`)}${button('Go in', 'go', `data-enter="${p.id}"`)}</span></li>`).join('') || none('No building with that name.')
  }
  const buildings = () => {
    word = ''
    open('buildings', 'Buildings', pic('house'), `${residents.length > 2 ? '<input class="field" id="search" aria-label="Search buildings" placeholder="Search buildings">' : ''}<ul class="places">${rows()}</ul>`, `${count(game.town.free, 'free place', 'free places')} for new agents.`)
  }

  const search = (text: string) => {
    word = text
    panel.querySelector('.places')!.innerHTML = rows()
  }

  /** Your own list of things to do. */
  const tasks = () => {
    const remove = (i: number, text: string) => `<button class="btn stop x" aria-label="Remove ${safe(text)}" data-remove="${i}">✕</button>`
    open('tasks', 'My tasks', pic('check'), `<ul class="notes">${mine.tasks.map(([t, done], i) => tick(safe(t), done, `data-mine="${i}"`).replace('</li>', () => `${remove(i, t)}</li>`)).join('') || none('Nothing to do. Add your first task below.')}</ul>
      <form class="send foot" data-form="task"><input class="field" id="task" maxlength="${limits.line}" aria-label="Add a task" placeholder="Something to do">${button('Add', 'go')}</form>`)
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
    }).join('') || none('Nothing yet. When this agent works with others, you see it here.')
  }).catch((error: unknown) => console.error('No activity', error))

  /** Opens the tasks or the routines in an agent's house. */
  const agentThing = (agent: Resident, what: string) => {
    const who = safe(agent.name)
    const own = profileOf(agent)
    if (what === 'tasks') {
      open('tasks', `${who}: tasks`, pic('check'), `<ul class="notes">${own.tasks.map(([t, done], i) => tick(safe(t), done, `data-task="${agent.id}:${i}"`)).join('') || none('No tasks yet.')}</ul><h3>Last activity</h3><ul class="notes" id="activity">${none('Looking…')}</ul>`)
      return void activity(agent)
    }
    open('routines', `${who}: routines`, pic('alert'), `<ul class="notes">${own.routines.map(([when, t]) => `<li><span><b>${safe(when)}</b><br>${safe(t)}</span></li>`).join('') || none('No routines yet.')}</ul>`)
  }
  const settings = () => open('settings', 'My house', pic('gear'), `<h3>Color of my house</h3>${toneButtons([...tones, '#3f6fe0'], mine.color, 'tone')}
    <ul class="facts"><li><button data-open="ai"><b>AI settings</b><span>${safe(nameOfModel(brains.settings.model))}<i></i></span></button></li><li><button data-usage=""><b>Usage today and this month</b><i></i></button></li><li><button data-open="layout"><b>Change the map in Layout</b><i></i></button></li></ul>`)
  return { buildings, search, tasks, addTask, removeTask, agentThing, settings }
}
