import type { ModelChoice, Sum } from '../../../shared/agent-events'
import type { Mind, Model } from '../../../shared/town'
import { brains, describe, effective, keyOf, levelsOf, linked, modelOf, nameOfLevel, nameOfModel, pickedModel, withModel } from '../state/mind'
import { readUsage, sumParts } from '../state/records'
import { type Resident, residents } from '../state/town'
import { button, face, safe } from './html'
import { drawLeft } from './left'
import type { Shell } from './shell'

export const option = (value: string, text: string, now: string, more = '') => `<option value="${safe(value)}" ${value === now ? 'selected' : ''}>${safe(text)}${more}</option>`
export const select = (what: string, title: string, options: string) => `<label><span>${title}</span><select class="field" id="pick-${what}" data-mind="${what}">${options}</select></label>`

const isFree = (m: ModelChoice) => m.about === 'Free'
const freeChip = '<i class="free">Free</i>'
const shortName = (m: ModelChoice) => (isFree(m) && m.name.replace(/[\s-]*\(?free\)?$/i, '')) || m.name
const allFree = (models: ModelChoice[]) => models.every(isFree)

const same = (now: string, name: string | undefined) => option('', name ? `Default (${name})` : 'Default', now)

const modelOptions = (model: Model | null, own: boolean) => {
  const now = model ? keyOf(model) : ''
  const known = brains.providers.some((p) => p.models.some((m) => keyOf({ provider: p.id, id: m.id }) === now))
  const models = brains.providers.filter((p) => p.models.length).map((p) => {
    const every = allFree(p.models)
    return `<optgroup><legend>${safe(p.name)}${every ? freeChip : ''}</legend>${p.models.map((m) => option(keyOf({ provider: p.id, id: m.id }), shortName(m), now, isFree(m) && !every ? ` ${freeChip}` : '')).join('')}</optgroup>`
  }).join('')
  return `${own ? same(now, nameOfModel(brains.settings.model)) : ''}${model && !known ? option(now, nameOfModel(model), now) : ''}${models}`
}
/** The lists of models and thinking levels. */
export const lists = (model: Model | null, thinking: string | null, real: Model, own = false) => {
  const levels = levelsOf(real)
  const lost = thinking && !levels.some((l) => l.id === thinking) ? option(thinking, nameOfLevel(real, thinking), thinking) : ''
  return select('model', own ? 'Model' : 'Default model', modelOptions(model, own))
    + select('thinking', own ? 'Thinking' : 'Default thinking level', `${own ? same(thinking ?? '', levels.find((l) => l.id === brains.settings.thinking)?.name) : ''}${lost}${levels.map((l) => option(l.id, l.name, thinking ?? '')).join('')}`)
}

/** Every agent with its icon, its name and the list that picks its model. */
export const staffList = () => `<ul class="staff">${[...residents].sort((a, b) => a.slot - b.slot).map((r) => `<li style="--team:${r.color}">${face(r)}<b>${safe(r.name)}</b><select class="field" id="staff-${r.id}" data-staff="${r.id}" aria-label="Model for ${safe(r.name)}">${modelOptions(r.mind.model, true)}</select></li>`).join('')}</ul>`

const mindLists = (mind: Mind) => linked() === 'no' ? '<p>No AI is connected. Connect one in App Settings, under AI Provider. Then you can choose a model here.</p>' : lists(mind.model, mind.thinking, effective(mind).model, true)
/** The model and thinking level of one agent, inside its settings or while it is being made. */
export const mindFields = (mind: Mind) => `<div class="mind" data-of="agent">${mindLists(mind)}</div>`

const brainLabel = (name: string) => (linked() === 'no' ? 'No AI is connected. Connect one' : `Model: ${name}. Change model and thinking`)
const brainName = (mind: Mind) => (linked() === 'no' ? 'Connect an AI' : nameOfModel(effective(mind).model))
const brainBody = (mind: Mind) => {
  const { model, thinking } = effective(mind)
  if (linked() === 'loading') return '<p>Looking for AI providers…</p>'
  if (linked() === 'no') return `<p>No AI is connected. Connect one first, and then you can choose a model.</p><div class="ask">${button('Connect an AI', 'go', 'data-settings="ai"')}</div>`
  const offers = brains.providers.filter((p) => p.ready && p.models.length)
  const now = keyOf(model)
  const count = offers.reduce((sum, p) => sum + p.models.length, 0)
  const models = offers.map((p) => {
    const every = allFree(p.models)
    return `<h3>${offers.length > 1 ? safe(p.name) : 'Model'}${every ? freeChip : ''}</h3><div class="brains" role="group" aria-label="${safe(p.name)}">${p.models.map((m) => {
      const key = keyOf({ provider: p.id, id: m.id })
      return `<button data-brain="${safe(key)}" aria-pressed="${key === now}"><b>${safe(shortName(m))}${isFree(m) && !every ? ` ${freeChip}` : ''}</b>${m.about && !isFree(m) ? `<span>${safe(m.about)}</span>` : ''}</button>`
    }).join('')}</div>`
  }).join('')
  const levels = levelsOf(model)
  const at = levels.findIndex((level) => level.id === thinking)
  const name = safe(levels[at]?.name ?? 'Automatic')
  const slide = levels.length > 1
    ? `<div class="slide" style="--at:${Math.max(at, 0) / (levels.length - 1)}"><input type="range" id="level" min="0" max="${levels.length - 1}" step="1" value="${Math.max(at, 0)}" aria-label="Thinking" aria-valuetext="${name}"><p aria-hidden="true">${levels.map(() => '<i></i>').join('')}</p></div><p class="poles" aria-hidden="true"><span>Faster</span><span>Thinks more</span></p>`
    : '<p>This model has no thinking levels.</p>'
  return `${count > 12 ? '<input class="field" id="which" aria-label="Search models" placeholder="Search models">' : ''}${count > 5 ? `<div class="roll">${models}</div>` : models}<h3>Thinking${levels.length > 1 ? ` <b class="chip make" id="level-name">${name}</b>` : ''}</h3>${slide}`
}
/** The button in an agent's chat that picks its model and how much it thinks. */
export const brainButton = ({ mind }: Resident) => {
  const name = safe(brainName(mind))
  return `<button class="brain" popovertarget="brain" aria-label="${brainLabel(name)}"><span>${name}</span></button>`
}
export const brainBox = ({ id, mind }: Resident) => `<div id="brain" popover data-id="${id}" role="dialog" aria-label="Model and thinking">${brainBody(mind)}</div>`

export const costNote = 'Tokens are the pieces of text the AI reads and writes. The cost is an estimate at API key prices. With a monthly plan or a free model you do not pay it on top.'
export const sums = (sum: Sum | undefined) => (sum?.answers ? `<dl class="sums">${sumParts(sum).map(([value, name]) => `<div><dt>${name}</dt><dd>${safe(value)}</dd></div>`).join('')}</dl>` : '<p>Nothing yet.</p>')

/** What agents think with, in their settings and while they are made. */
export const makeMind = ({ panel, stage, state, open, attempt, stored }: Shell) => {
  const brain = () => {
    const box = stage().querySelector<HTMLElement>('#brain')
    const agent = residents.find((r) => r.id === box?.dataset.id)
    return box && agent ? { box, agent } : null
  }
  const drawBrain = () => {
    const now = brain()
    if (!now) return
    const { box, agent } = now
    const at = document.activeElement instanceof HTMLElement && box.contains(document.activeElement) ? document.activeElement : null
    const [word, top] = [box.querySelector<HTMLInputElement>('#which')?.value ?? '', box.querySelector('.roll')?.scrollTop]
    box.innerHTML = brainBody(agent.mind)
    const field = box.querySelector<HTMLInputElement>('#which')
    if (field) field.value = word
    search(word)
    if (top !== undefined) box.querySelector('.roll')?.scrollTo(0, top)
    if (at) (box.querySelector<HTMLElement>(at.id ? `#${at.id}` : '[data-brain][aria-pressed=true]') ?? box.querySelector<HTMLElement>('button'))?.focus()
    const opener = stage().querySelector<HTMLElement>('.brain')!
    const name = brainName(agent.mind)
    opener.ariaLabel = brainLabel(name)
    opener.firstElementChild!.textContent = name
  }
  const drawFields = () => {
    const own = panel.querySelector('[data-of=agent]')
    if (!own || !state.born) return
    const [model, thinking] = [...own.querySelectorAll('select')]
    const at = [model, thinking].find((field) => field && field === document.activeElement)?.dataset.mind
    own.innerHTML = mindLists(state.born.mind)
    if (at) own.querySelector<HTMLElement>(`[data-mind=${at}]`)!.focus()
  }
  const keepBrain = (agent: Resident, mind: Mind) => {
    agent.mind = mind
    // Its settings can be open beside the chat.
    if (state.born?.id === agent.id) {
      state.born.mind = mind
      drawFields()
    }
    stored()
  }
  /** Another model was picked in the chat. */
  const pick = (key: string) => {
    const [now, model] = [brain(), modelOf(key)]
    if (!now || !model) return
    keepBrain(now.agent, pickedModel(now.agent.mind, model))
    drawBrain()
    drawLeft()
  }
  /** Another model was picked for an agent in App Settings. An empty `key` is the default model. */
  const assign = (id: string, key: string) => {
    const [agent, model] = [residents.find((r) => r.id === id), modelOf(key)]
    if (!agent) return
    keepBrain(agent, model ? pickedModel(agent.mind, model) : withModel(agent.mind, null))
    drawBrain()
    drawLeft()
  }
  const seen = () => stage().querySelector('#brain [aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
  const search = (text: string) => {
    const wanted = text.trim().toLowerCase()
    stage().querySelectorAll('#brain .brains').forEach((group) => {
      const all = [...group.querySelectorAll('button')]
      const free = group.previousElementSibling?.querySelector('.free') ? ' free' : ''
      all.forEach((one) => { one.hidden = !`${one.textContent}${free}`.toLowerCase().includes(wanted) })
      group.classList.toggle('none', all.every((one) => one.hidden))
    })
  }
  /** The thinking line moves. It is saved when it is let go. */
  const slide = (field: HTMLInputElement, done: boolean) => {
    const now = brain()
    const levels = now ? levelsOf(effective(now.agent.mind).model) : []
    const level = levels[Number(field.value)]
    if (!now || !level) return
    field.parentElement!.style.setProperty('--at', String(Number(field.value) / (levels.length - 1)))
    field.setAttribute('aria-valuetext', level.name)
    stage().querySelector('#level-name')!.textContent = level.name
    if (done) keepBrain(now.agent, { ...now.agent.mind, thinking: level.id })
  }
  const redraw = () => {
    drawBrain()
    drawLeft()
    drawFields()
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
  return { usage, change, redraw, describe, pick, assign, slide, search, seen }
}
