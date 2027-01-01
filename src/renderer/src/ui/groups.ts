import type { Group } from '../../../shared/agent-events'
import { limits } from '../../../shared/town'
import { dropGroup, groupOf, groupTaken, groups, roomForGroup, saveGroup } from '../state/groups'
import { inbox } from '../state/inbox'
import { button, face, none, pic, safe } from './html'
import type { Shell } from './shell'

/** The page where a section of the chat list is made, changed or deleted. */
export const makeGroups = ({ panel, open, close, touch, tell }: Shell, changed: () => void) => {
  let old: Group | null = null

  const edit = (group: Group | null) => {
    if (!group && !roomForGroup()) return
    old = group
    const chats = inbox().sort((a, b) => Number(group?.chats.includes(b.id) ?? false) - Number(group?.chats.includes(a.id) ?? false))
    const rows = chats.map(({ id, name, agent }) => {
      const other = groupOf(id)
      return `<li><button class="tick" role="checkbox" aria-checked="${Boolean(group && other === group)}" data-sort="${id}"><i></i>${agent ? face(agent) : pic('channel')}<span>${safe(name)}${other && other !== group ? `<small>Now in ${safe(other.name)}</small>` : ''}</span></button></li>`
    }).join('')
    open('group', group ? safe(group.name) : 'New Section', pic('section'), `<form id="flock" data-form="group"><label for="gname">Name</label><input class="field" id="gname" maxlength="${limits.name}" required pattern=".*\\S.*" title="Write a name" value="${safe(group?.name ?? '')}" placeholder="Work"></form>
      <h3>Agents and groups</h3>${chats.length > 8 ? '<input class="field" id="seek" aria-label="Search agents and groups" placeholder="Search">' : ''}<ul class="choose">${rows || none('No chats yet. You can add them later.')}</ul>
      <div class="ask foot">${group ? button('Delete section', 'stop', 'data-ungroup') : ''}${button('Cancel', 'plain', 'data-back')}${button(group ? 'Save' : 'Make section', 'go', 'form="flock"')}</div>`)
    if (!group) panel.querySelector<HTMLElement>('#gname')!.focus()
  }
  const search = (text: string) => {
    const word = text.trim().toLowerCase()
    panel.querySelectorAll<HTMLElement>('.choose li').forEach((row) => { row.hidden = !row.querySelector('span')!.firstChild!.textContent!.toLowerCase().includes(word) })
  }
  const settle = (name: string, input: HTMLInputElement) => {
    if (groupTaken(name, old)) {
      input.setCustomValidity('Another section has this name.')
      return input.reportValidity()
    }
    saveGroup(old, name, [...panel.querySelectorAll<HTMLElement>('[data-sort][aria-checked=true]')].map((one) => one.dataset.sort!))
    changed()
    close()
    tell(old ? 'Saved.' : `${name} is ready.`)
  }
  /** Whether the button was one of this page or opens it. */
  const press = (data: DOMStringMap, hit: HTMLElement) => {
    if (data.group !== undefined) edit(data.group ? groups()[Number(data.group)] : null)
    else if (data.sort) {
      hit.setAttribute('aria-checked', String(hit.getAttribute('aria-checked') !== 'true'))
      touch()
    } else if (data.ungroup !== undefined && old) {
      const { name } = old
      const undo = dropGroup(old)
      changed()
      close()
      tell(`${name} was deleted. Its chats are still here.`, () => {
        undo()
        changed()
        return Promise.resolve(1)
      })
    } else return false
    return true
  }
  return { press, search, settle }
}
