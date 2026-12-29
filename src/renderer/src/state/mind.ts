import { type ModelChoice, type ProviderInfo, type Settings, newSettings } from '../../../shared/agent-events'
import type { Mind, Model } from '../../../shared/town'
import { api } from './store'

/** The town's AI settings, and what the AI services on this computer offer. */
export const brains: { settings: Settings; providers: ProviderInfo[] } = { settings: newSettings(), providers: [] }

export const loadSettings = async () => { brains.settings = { ...newSettings(), ...await api().settings.load() } }
export const loadProviders = async () => { brains.providers = await api().providers.list() }
export const saveSettings = async (next: Settings) => {
  await api().settings.save(next)
  brains.settings = next
}

/** Whether agents can use an AI right now. `loading` until main has answered. */
export const linked = (): 'loading' | 'yes' | 'no' => (!brains.providers.length ? 'loading' : brains.providers.some((p) => p.ready) ? 'yes' : 'no')

export const choiceOf = (model: Model): ModelChoice | undefined => brains.providers.find((p) => p.id === model.provider)?.models.find((m) => m.id === model.id)
export const nameOfModel = (model: Model) => choiceOf(model)?.name ?? model.id
const usual = (model: Model) => ['medium', 'high'].map((id) => levelsOf(model).find((level) => level.id === id)).find(Boolean) ?? levelsOf(model)[0]
/** The thinking levels a model has. A model we know nothing about keeps the level that was set. */
export const levelsOf = (model: Model) => choiceOf(model)?.thinking ?? []
export const nameOfLevel = (model: Model, id: string) => levelsOf(model).find((level) => level.id === id)?.name ?? id
const has = (model: Model, level: string) => !choiceOf(model) || levelsOf(model).some((one) => one.id === level)

/** What an agent really uses, with the town's choices filled in. */
export const effective = (mind: Mind) => ({ model: mind.model ?? brains.settings.model, thinking: mind.thinking ?? brains.settings.thinking })
export const describe = (mind: Mind) => {
  const { model, thinking } = effective(mind)
  return has(model, thinking) ? `${nameOfModel(model)}, ${nameOfLevel(model, thinking).toLowerCase()} thinking` : nameOfModel(model)
}

/** Another model for an agent. A thinking level the new model does not have goes back to the town's. */
export const withModel = (mind: Mind, model: Model | null): Mind =>
  ({ model, thinking: mind.thinking && has(model ?? brains.settings.model, mind.thinking) ? mind.thinking : null })
/** Another model for an agent, picked in its chat. The level it thinks at is always one that model has. */
export const pickedModel = (mind: Mind, model: Model): Mind => {
  const next = withModel(mind, model)
  const levels = levelsOf(model)
  if (!levels.length || has(model, effective(next).thinking)) return next
  return { model, thinking: usual(model).id }
}
/** Another model for the town. */
export const townWith = (settings: Settings, model: Model): Settings =>
  ({ ...settings, model, thinking: has(model, settings.thinking) ? settings.thinking : levelsOf(model).length ? usual(model).id : settings.thinking })

export const movedTo = (settings: Settings, id: string): Settings | null => {
  const [now, next] = [settings.model.provider, id].map((one) => brains.providers.find((p) => p.id === one))
  if (now?.way || !next?.ready || !next.models.length) return null
  const { model } = newSettings()
  return townWith(settings, model.provider === id && choiceOf(model) ? model : { provider: id, id: next.models[0].id })
}

/** A model as one word, for a list on the page, and back. */
export const keyOf = ({ provider, id }: Model) => `${provider} ${id}`
export const modelOf = (key: string): Model | null => {
  const [provider, id] = key.split(' ')
  return provider && id ? { provider, id } : null
}
