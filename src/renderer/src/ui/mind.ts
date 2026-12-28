import { type ProviderInfo, type Sum, atOnceLimits, budgetLimits } from '../../../shared/agent-events'
import { type Mind, type Model, limits } from '../../../shared/town'
import { brains, choiceOf, describe, effective, keyOf, levelsOf, loadProviders, modelOf, nameOfLevel, nameOfModel, saveSettings, townWith, withModel } from '../state/mind'
import { readUsage, sumParts } from '../state/records'
import { api } from '../state/store'
import { residents } from '../state/town'
import { button, face, pic, safe } from './html'
import type { Shell } from './shell'

const option = (value: string, text: string, now: string) => `<option value="${safe(value)}" ${value === now ? 'selected' : ''}>${safe(text)}</option>`
const select = (what: string, title: string, options: string) => `<label><span>${title}</span><select class="field" data-mind="${what}">${options}</select></label>`

/** The lists of models and thinking levels. `none` is the first choice an agent has: the same as the town. */
const lists = (model: Model | null, thinking: string | null, real: Model, none: { model: string; thinking: string } | null) => {
  const now = model ? keyOf(model) : ''
  const known = brains.providers.some((p) => p.models.some((m) => keyOf({ provider: p.id, id: m.id }) === now))
  const models = brains.providers.map((p) => `<optgroup label="${safe(p.name)}">${p.models.map((m) => option(keyOf({ provider: p.id, id: m.id }), m.name, now)).join('')}</optgroup>`).join('')
  const levels = levelsOf(real)
  const about = choiceOf(real)?.about
  const lost = thinking && !levels.some((l) => l.id === thinking) ? option(thinking, nameOfLevel(real, thinking), thinking) : ''
  return select('model', 'Model', `${none ? option('', none.model, now) : ''}${model && !known ? option(now, nameOfModel(model), now) : ''}${models}`)
    + select('thinking', 'Thinking', `${none ? option('', none.thinking, thinking ?? '') : ''}${lost}${levels.map((l) => option(l.id, l.name, thinking ?? '')).join('')}`)
    + (about ? `<p>${safe(nameOfModel(real))}: ${safe(about)}.</p>` : '')
}

const mindLists = (mind: Mind) => {
  const { settings } = brains
  return lists(mind.model, mind.thinking, effective(mind).model, { model: `Same as the town (${nameOfModel(settings.model)})`, thinking: `Same as the town (${nameOfLevel(settings.model, settings.thinking)})` })
}
/** The model and thinking level of one agent, inside its settings or while it is being made. */
export const mindFields = (mind: Mind) => `<div class="mind" data-of="agent">${mindLists(mind)}</div>`

const budgets = [budgetLimits.least, 0.25, 0.5, 1, 2, 5, 10, budgetLimits.most]

/** The AI settings of the town: what agents think with, how many work at once, and how you are signed in. */
export const makeMind = ({ panel, state, open, tell, attempt }: Shell) => {
  const townLists = () => {
    const { model, thinking, atOnce, budget } = brains.settings
    const { least, most } = atOnceLimits
    return select('atOnce', 'Agents working at once', Array.from({ length: most - least + 1 }, (_, i) => option(String(i + least), String(i + least), String(atOnce))).join(''))
      + select('budget', 'Most one message may cost', [...new Set([...budgets, budget])].sort((a, b) => a - b).map((n) => option(String(n), `$${n.toFixed(2)}`, String(budget))).join('')) + lists(model, thinking, model, null)
  }
  const keyBox = (p: ProviderInfo) => p.key === 'none'
    ? `<form class="send" data-form="key" data-provider="${p.id}"><input class="field" type="password" autocomplete="off" spellcheck="false" maxlength="${limits.key}" aria-label="API key for ${safe(p.name)}" placeholder="API key, if you want to use one">${button('Save key', 'go')}</form>`
    : `<p>${p.key === 'saved' ? 'Your API key is saved and locked by this computer.' : 'This computer has no safe place for keys, so your API key is only kept until you close the app.'}</p><div class="ask">${button('Remove the key', 'stop', `data-unkey="${p.id}"`)}</div>`
  const services = () => brains.providers.map((p) => `<h3>${safe(p.name)} <b class="chip ${p.ready ? 'ready' : 'make'}">${p.ready ? 'Ready' : 'Not signed in'}</b></h3><p>${safe(p.account)}</p>${keyBox(p)}`).join('') || '<p>Looking for AI services…</p>'
  const redraw = () => {
    const [town, box] = [panel.querySelector('[data-of=town]'), panel.querySelector('#services')]
    if (town) town.innerHTML = townLists()
    const own = panel.querySelector('[data-of=agent]')
    if (own) {
      const [model, thinking] = [...own.querySelectorAll('select')]
      const at = [model, thinking].find((field) => field === document.activeElement)?.dataset.mind
      own.innerHTML = mindLists({ model: modelOf(model.value), thinking: thinking.value || null })
      if (at) own.querySelector<HTMLElement>(`[data-mind=${at}]`)!.focus()
    }
    // Never throws away a key that is being typed.
    if (box && ![...box.querySelectorAll('input')].some((input) => input.value)) box.innerHTML = services()
  }
  const refresh = () => loadProviders().then(redraw).catch((error: unknown) => console.error('No list of AI services', error))
  const show = () => {
    open('ai', 'AI settings', pic('star'), `<p>What your agents think with. Each agent can have its own choice: open its settings.</p><div class="mind gap" data-of="town">${townLists()}</div><p class="gap">More thinking gives better answers to hard questions. It is slower and uses more of your plan or money. One message can make several agents work; when that reaches the limit, they stop.</p><h3>Usage</h3>${button('See usage', 'info', 'data-usage=""')}<div id="services">${services()}</div>`, 'What you write to an agent, and the files it reads for you, go to the AI service you choose here. Everything else stays on this computer.')
    void refresh()
  }
  const sums = (sum: Sum | undefined) => (sum?.answers ? `<dl class="sums">${sumParts(sum).map(([value, name]) => `<div><dt>${name}</dt><dd>${safe(value)}</dd></div>`).join('')}</dl>` : '<p>Nothing yet.</p>')
  /** What one agent used so far, or the whole town when `id` is empty. */
  const usage = (id: string) => attempt(readUsage, ({ today, month, agents }) => {
    const agent = residents.find((r) => r.id === id)
    if (id && !agent) return
    open(agent ? `usage ${id}` : 'usage', agent ? `${safe(agent.name)}: usage` : 'Usage', agent ? face(agent) : pic('table'), agent ? `<h3>So far</h3>${sums(agents[id])}` : `<h3>Today</h3>${sums(today)}<h3>This month</h3>${sums(month)}`,
      'Tokens are the pieces of text the AI reads and writes. The cost is an estimate at API key prices. With a Claude plan you do not pay it on top.')
  })
  const setKey = (provider: string, key: string | null) => attempt(() => api().providers.key({ provider, key }), () => {
    panel.querySelectorAll<HTMLInputElement>('#services input').forEach((input) => { input.value = '' })
    void refresh()
    tell(key ? 'The key is in use from now on.' : 'The key was removed.')
  })
  /** One of the lists changed. `keep` saves an agent's new choice. */
  const change = (field: HTMLSelectElement, mind: Mind | null, keep: (mind: Mind) => void) => {
    const { dataset: { mind: what }, value } = field
    const again = (box: Element, html: string) => {
      box.innerHTML = html
      box.querySelector<HTMLElement>(`[data-mind=${what}]`)?.focus()
    }
    if (field.closest('[data-of=town]')) {
      const { settings } = brains
      const model = modelOf(value)
      const next = what === 'model' ? (model ? townWith(settings, model) : settings) : what === 'thinking' ? { ...settings, thinking: value } : { ...settings, [what === 'budget' ? 'budget' : 'atOnce']: Number(value) }
      return attempt(() => saveSettings(next), () => {
        if (state.showing === 'ai') again(panel.querySelector('[data-of=town]')!, townLists())
      })
    }
    if (!mind) return
    const next = what === 'model' ? withModel(mind, modelOf(value)) : { ...mind, thinking: value || null }
    keep(next)
    again(field.closest('.mind')!, mindLists(next))
  }
  return { show, usage, setKey, change, refresh, describe }
}
