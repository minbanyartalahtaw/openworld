import type { Joined, ModelChoice, PlanLimit, ProviderInfo, Way } from '../../shared/agent-events'
import type { Model } from '../../shared/town'
import type { Keys } from '../store/keys'
import type { Links } from '../store/links'
import { type AgentProvider, ProviderTrouble, type ProviderState } from './provider'

const noKey = 'There is no API key. Paste one in App Settings.'

/** The AI services this app can use. Adding one means adding it to the list `main` passes in. */
export class Providers {
  /** What each service offered when it was last asked. */
  private offers = new Map<string, ProviderInfo>()

  constructor(private all: readonly AgentProvider[], private keys: Keys, private links: Links) {}

  get(id: string): AgentProvider | undefined {
    return this.all.find((provider) => provider.id === id)
  }

  /** What a turn may use. Only what the user connected, and never another way instead. */
  async access(id: string): Promise<{ key: string | null }> {
    const way = await this.way(id)
    if (!way) {
      const other = (await Promise.all(this.all.map((one) => this.way(one.id)))).some(Boolean)
      throw new ProviderTrouble('signin', other ? `${this.get(id)?.name ?? 'The AI provider of this model'} is not connected. Connect it in App Settings, or choose another model.` : 'No AI provider is connected. Connect one in App Settings, and then press Try again.')
    }
    const key = way === 'key' ? await this.keys.get(id) : null
    if (way === 'key' && !key) throw new ProviderTrouble('signin', noKey)
    return { key }
  }

  async connect(id: string, way: Way, fresh: string | null): Promise<Joined> {
    const provider = this.known(id)
    if (way === 'account') {
      const { ready, account } = await this.ask(provider, null)
      if (ready) this.link(id, way)
      return { ok: ready, text: ready ? 'Connected. Your agents can answer now.' : account }
    }
    const key = fresh ?? await this.keys.get(id)
    if (!key) return { ok: false, text: noKey }
    const good = await provider.accepts(key)
    if (good === false) return { ok: false, text: `${provider.name} did not accept this API key. Check that you copied all of it.` }
    if (fresh) await this.keys.set(id, fresh)
    this.link(id, way)
    return { ok: true, text: good ? 'Connected. Your agents can answer now.' : 'Connected, but the key could not be checked right now.' }
  }

  disconnect(id: string): void {
    this.known(id)
    this.link(id, null)
  }

  async removeKey(id: string): Promise<void> {
    this.known(id)
    if (await this.way(id) === 'key') this.link(id, null)
    await this.keys.set(id, null)
  }

  list(): Promise<ProviderInfo[]> {
    return Promise.all(this.all.map((provider) => this.look(provider)))
  }

  /** What is left of every plan the user connected. A key has no plan, so it is never asked. */
  async left(): Promise<PlanLimit[]> {
    const all = await Promise.all(this.all.map(async (one) => (one.left && await this.way(one.id) === 'account' ? one.left() : [])))
    return all.flat()
  }

  /** The thinking level to use: the wanted one, unless we know that this model does not have it. */
  async thinking({ provider: id, id: model }: Model, wanted: string): Promise<string | null> {
    if (!this.get(id)) return null
    const levels = (await this.choice({ provider: id, id: model }))?.thinking
    return !levels || levels.some((level) => level.id === wanted) ? wanted : null
  }

  async nameOf(model: Model): Promise<string> {
    return (await this.choice(model))?.name ?? model.id
  }

  private async choice({ provider: id, id: model }: Model): Promise<ModelChoice | undefined> {
    const provider = this.get(id)
    const info = provider && (this.offers.get(id) ?? await this.look(provider))
    return info?.models.find((one) => one.id === model)
  }

  private known(id: string): AgentProvider {
    const provider = this.get(id)
    if (!provider) throw new Error('No such AI provider')
    return provider
  }

  /** A key that was saved before the app asked for a connection counts as connected: the user gave it for that. */
  private async way(id: string): Promise<Way | null> {
    const chosen = this.links.get(id)
    return chosen !== undefined ? chosen : await this.keys.get(id) === null ? null : 'key'
  }

  private link(id: string, way: Way | null): void {
    this.links.set(id, way)
    this.offers.delete(id)
  }

  private async ask(provider: AgentProvider, key: string | null): Promise<ProviderState> {
    try {
      return await provider.look(key)
    } catch (error) {
      console.error('No answer from', provider.id, error instanceof Error ? error.name : '')
      return { ready: false, account: `${provider.name} could not be started on this computer.`, models: [] }
    }
  }

  private async look(provider: AgentProvider): Promise<ProviderInfo> {
    const { id, name, ways } = provider
    const [way, key] = [await this.way(id), await this.keys.get(id)]
    const about = { id, name, ways, way, key: await this.keys.state(id) }
    if (!way) return { ...about, ready: false, account: 'Not connected.', models: [] }
    if (way === 'key' && !key) return { ...about, ready: false, account: noKey, models: [] }
    const state = await this.ask(provider, way === 'key' ? key : null)
    const info = { ...about, ...state }
    if (state.ready) this.offers.set(id, info)
    return info
  }
}
