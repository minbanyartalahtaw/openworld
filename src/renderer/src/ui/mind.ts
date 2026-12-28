import type { Sum } from '../../../shared/agent-events'
import type { Mind, Model } from '../../../shared/town'
import { brains, choiceOf, describe, effective, keyOf, levelsOf, modelOf, nameOfLevel, nameOfModel, withModel } from '../state/mind'
import { readUsage, sumParts } from '../state/records'
import { residents } from '../state/town'
import { face, safe } from './html'
import type { Shell } from './shell'

export const option = (value: string, text: string, now: string) => `<option value="${safe(value)}" ${value === now ? 'selected' : ''}>${safe(text)}</option>`
export const select = (what: string, title: string, options: string) => `<label><span>${title}</span><select class="field" id="pick-${what}" data-mind="${what}">${options}</select></label>`

const same = (now: string) => option('', 'Same as the town', now)

/** The lists of models and thinking levels. */
export const lists = (model: Model | null, thinking: string | null, real: Model, uses = '') => {
  const now = model ? keyOf(model) : ''
  const known = brains.providers.some((p) => p.models.some((m) => keyOf({ provider: p.id, id: m.id }) === now))
  const models = brains.providers.map((p) => `<optgroup label="${safe(p.name)}">${p.models.map((m) => option(keyOf({ provider: p.id, id: m.id }), m.name, now)).join('')}</optgroup>`).join('')
  const levels = levelsOf(real)
  const about = choiceOf(real)?.about
  const lost = thinking && !levels.some((l) => l.id === thinking) ? option(thinking, nameOfLevel(real, thinking), thinking) : ''
  return select('model', uses ? 'Model' : 'Default model', `${uses ? same(now) : ''}${model && !known ? option(now, nameOfModel(model), now) : ''}${models}`)
    + select('thinking', uses ? 'Thinking' : 'Default thinking level', `${uses ? same(thinking ?? '') : ''}${lost}${levels.map((l) => option(l.id, l.name, thinking ?? '')).join('')}`)
    + (about || uses ? `<p>${uses ? `Uses ${safe(uses)}.` : `${safe(nameOfModel(real))}:`} ${about ? `${safe(about)}.` : ''}</p>` : '')
}

const mindLists = (mind: Mind) => lists(mind.model, mind.thinking, effective(mind).model, describe(mind))
/** The model and thinking level of one agent, inside its settings or while it is being made. */
export const mindFields = (mind: Mind) => `<div class="mind" data-of="agent">${mindLists(mind)}</div>`

export const costNote = 'Tokens are the pieces of text the AI reads and writes. The cost is an estimate at API key prices. With a Claude plan you do not pay it on top.'
export const sums = (sum: Sum | undefined) => (sum?.answers ? `<dl class="sums">${sumParts(sum).map(([value, name]) => `<div><dt>${name}</dt><dd>${safe(value)}</dd></div>`).join('')}</dl>` : '<p>Nothing yet.</p>')

/** What agents think with, in their settings and while they are made. */
export const makeMind = ({ panel, open, attempt }: Shell) => {
  const redraw = () => {
    const own = panel.querySelector('[data-of=agent]')
    if (!own) return
    const [model, thinking] = [...own.querySelectorAll('select')]
    const at = [model, thinking].find((field) => field === document.activeElement)?.dataset.mind
    own.innerHTML = mindLists({ model: modelOf(model.value), thinking: thinking.value || null })
    if (at) own.querySelector<HTMLElement>(`[data-mind=${at}]`)!.focus()
  }
  /** What one agent used so far. */
  const usage = (id: string) => attempt(readUsage, ({ agents }) => {
    const agent = residents.find((r) => r.id === id)
    if (agent) open(`usage ${id}`, `${safe(agent.name)}: usage`, face(agent), `<h3>So far</h3>${sums(agents[id])}`, costNote)
  })
  /** One of the lists changed. `keep` saves an agent's new choice. */
  const change = (field: HTMLSelectElement, mind: Mind | null, keep: (mind: Mind) => void) => {
    const { dataset: { mind: what }, value } = field
    if (!mind) return
    const next = what === 'model' ? withModel(mind, modelOf(value)) : { ...mind, thinking: value || null }
    keep(next)
    const box = field.closest('.mind')!
    box.innerHTML = mindLists(next)
    box.querySelector<HTMLElement>(`[data-mind=${what}]`)?.focus()
  }
  return { usage, change, redraw, describe }
}
