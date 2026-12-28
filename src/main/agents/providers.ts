import type { ModelChoice, ProviderInfo } from '../../shared/agent-events'
import type { Model } from '../../shared/town'
import type { Keys } from '../store/keys'
import type { AgentProvider } from './provider'

/** The AI services this app can use. Adding one means adding it to the list `main` passes in. */
export class Providers {
  /** What each service offered when it was last asked. */
  private known = new Map<string, ProviderInfo>()

  constructor(private all: readonly AgentProvider[], private keys: Keys) {}

  get(id: string): AgentProvider | undefined {
    return this.all.find((provider) => provider.id === id)
  }

  key(id: string): Promise<string | null> {
    return this.keys.get(id)
  }

  async setKey(id: string, key: string | null): Promise<void> {
    if (!this.get(id)) throw new Error('No such AI provider')
    await this.keys.set(id, key)
    this.known.delete(id)
  }

  list(): Promise<ProviderInfo[]> {
    return Promise.all(this.all.map((provider) => this.look(provider)))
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
    const info = provider && (this.known.get(id) ?? await this.look(provider))
    return info?.models.find((one) => one.id === model)
  }

  private async look(provider: AgentProvider): Promise<ProviderInfo> {
    const about = { id: provider.id, name: provider.name, key: await this.keys.state(provider.id) }
    try {
      const info = { ...about, ...await provider.look(await this.key(provider.id)) }
      this.known.set(provider.id, info)
      return info
    } catch (error) {
      console.error('No answer from', provider.id, error instanceof Error ? error.name : '')
      return { ...about, ready: false, account: `${provider.name} could not be started on this computer.`, models: this.known.get(provider.id)?.models ?? [] }
    }
  }
}
