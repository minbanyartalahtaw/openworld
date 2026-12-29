import type { Seen, Terminal, TerminalMode } from '../../../shared/town'
import { limits, terminalModes, usualSteps } from '../../../shared/town'
import { api } from '../state/store'
import { canUse, folderName, loadTerminals, modeNames, stepChoices, terminals, withFolder, withWriting, withoutFolder } from '../state/terminal'
import { button, safe, topic, why } from './html'
import type { Shell } from './shell'

const about: Record<TerminalMode, string> = {
  off: '',
  own: '',
  full: '<p class="care">It can use everything on this computer. It asks before risky commands.</p>'
}
const always = (name: string) => `<li><b>${name}</b><span>Can change</span></li>`

const folders = (see: Seen[]) => `<h4 id="sees">Folders it can use</h4><ul class="sees" aria-labelledby="sees">${always('Its own folder')}${always('Shared folder')}${see.map(({ path, write }, i) => {
  const name = safe(folderName(path))
  return `<li><div><b>${name}</b><small title="${safe(path)}">${safe(path)}</small></div><select class="field" data-see-write="${i}" aria-label="What it can do in ${name}"><option value="" ${write ? '' : 'selected'}>Look only</option><option value="yes" ${write ? 'selected' : ''}>Can change</option></select><button type="button" class="drop" data-see-drop="${i}" title="Remove from the list" aria-label="Remove ${name} from the list">✕</button></li>`
}).join('')}<li><button type="button" class="more" data-see-add ${see.length >= limits.seen ? 'disabled' : ''}>${see.length >= limits.seen ? `The list is full: ${limits.seen} folders` : '<i aria-hidden="true">+</i>Add a folder'}</button></li></ul>`

const body = (terminal: Terminal) => {
  const { mode, see, steps } = terminal
  const modes = terminalModes.map((one) => `<button type="button" data-access="${one}" aria-pressed="${one === mode}" ${canUse(one) || one === mode ? '' : 'disabled'}>${modeNames[one]}</button>`).join('')
  const most = `<option value="">Default (${usualSteps(mode)})</option>${stepChoices(terminal).map((n) => `<option value="${n}" ${n === steps ? 'selected' : ''}>${n}</option>`).join('')}`
  return `<div class="seg" role="group" aria-label="Terminal">${modes}</div>${about[mode]}${terminals.ready.why && !(canUse('own') && canUse('full')) ? `<p>${safe(terminals.ready.why)}</p>` : ''}
    ${mode === 'own' ? folders(see) : ''}
    <div class="most"><label for="pick-steps">Step limit</label><select class="field" id="pick-steps" data-mind="steps" aria-describedby="tip-terminal">${most}</select></div>`
}
const more = why('terminal', 'What it can use', '<b>Off:</b> no commands.<br><b>Own folders:</b> only folders you choose.<br><b>Full computer:</b> everything, but it asks before risky commands.<br><b>Step limit:</b> how many steps fit in one answer.')
export const terminalFields = (terminal: Terminal) => `${topic('Terminal', more)}<div class="reach" data-of="terminal">${body(terminal)}</div>`

export const makeTerminal = ({ panel, state, attempt, tell, touch }: Shell) => {
  const draw = (focus?: string) => {
    const box = panel.querySelector('[data-of=terminal]')
    if (!box || !state.born) return
    box.innerHTML = body(state.born.terminal)
    if (focus) (box.querySelector<HTMLElement>(focus) ?? box.querySelector<HTMLElement>('[data-see-add]'))?.focus()
  }
  const keep = (next: Terminal, focus: string) => {
    if (!state.born || next === state.born.terminal) return
    state.born.terminal = next
    touch()
    draw(focus)
  }
  const refresh = () => {
    const before = JSON.stringify(terminals.ready)
    loadTerminals().then(() => { if (JSON.stringify(terminals.ready) !== before && !panel.querySelector('[data-of=terminal]')?.contains(document.activeElement)) draw() }).catch((error: unknown) => console.error('The terminal could not be checked', error))
  }
  const change = (field: HTMLSelectElement) => {
    const now = state.born?.terminal
    if (!now) return
    if (field.dataset['seeWrite'] !== undefined) return keep(withWriting(now, Number(field.dataset['seeWrite'])), `[data-see-write="${field.dataset['seeWrite']}"]`)
    keep({ ...now, steps: field.value ? Number(field.value) : null }, '[data-mind=steps]')
  }
  const press = (data: DOMStringMap) => {
    const now = state.born?.terminal
    const mode = terminalModes.find((one) => one === data['access'])
    if (mode && now) keep(mode === now.mode ? now : { ...now, mode }, `[data-access=${mode}]`)
    else if (data['seeDrop'] !== undefined && now) keep(withoutFolder(now, Number(data['seeDrop'])), '[data-see-add]')
    else if (data['seeAdd'] !== undefined && now) {
      const { born } = state
      attempt(() => api().agents.pickFolder(), (found) => {
        if (!found || !born || state.born !== born || !panel.querySelector('[data-of=terminal]')) return
        if ('problem' in found) return tell(found.problem)
        const next = withFolder(born.terminal, found.path)
        if (next === born.terminal) return tell('This folder is already in the list.')
        keep(next, '[data-see-add]')
      })
    } else return false
    return true
  }
  return { change, press, refresh }
}

export const stopButton = (agent: string, command: string) => button('Stop', 'stop', `data-kill="${safe(command)}" data-id="${agent}"`)
