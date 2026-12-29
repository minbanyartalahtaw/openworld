import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { WayInfo } from '../../../shared/agent-events'
import { type AgentProvider, type Picture, type ProviderState, type Step, type Turn, ProviderTrouble } from '../provider'
import { Commands } from './command'
import { Engine, Refused, type Start } from './engine'
import { Guard } from './guard'
import { type Offer, choices, go, idOf, zen } from './models'
import { type Offered, TownServer, offered } from './server'
import { roomFor, steps } from './steps'

const agent = 'world'
const town = 'town'

const rule = (action: string, effect: 'allow' | 'ask' | 'deny'): object => ({ action, resource: '*', effect })
const configOf = ({ system, files, steps }: Turn, tools: Offered[], room: number | undefined): object => ({
  agents: {
    title: { disabled: true },
    [agent]: {
      mode: 'primary', system, steps,
      permissions: [rule('*', 'deny'), ...(files ? ['read', 'edit', 'glob', 'grep', 'external_directory'].map((name) => rule(name, 'ask')) : []), ...(tools.length ? [rule(`${town}_*`, 'allow')] : [])]
    }
  },
  ...(room && { compaction: { auto: true, background: false, buffer: room > roomFor * 1.2 ? room - roomFor : '20%' } })
})

export function promptOf(prompt: string, pictures: Picture[], sees: boolean): { text: string; files?: { uri: string; name: string }[] } {
  if (!pictures.length) return { text: prompt }
  const names = pictures.map(({ path }) => `"${path}"`).join(', ')
  if (!sees) return { text: `(You cannot see pictures with this model, so you did not get ${names}. If it matters, tell the user to choose a model that can.)\n\n${prompt}` }
  return { text: `The pictures, in this order: ${names}\n\n${prompt}`, files: pictures.map(({ path, data }) => ({ uri: `data:image/webp;base64,${Buffer.from(data).toString('base64')}`, name: path })) }
}

async function planOf(key: string): Promise<'plan' | 'none' | 'wrong' | null> {
  try {
    const { status } = await fetch('https://opencode.ai/inference/go/v1/usage', { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10_000) })
    return status === 401 ? 'wrong' : status === 200 ? 'plan' : status === 403 ? 'none' : null
  } catch {
    return null
  }
}

export class OpenCodeProvider implements AgentProvider {
  readonly id = 'opencode'
  readonly name = 'OpenCode'
  readonly ways: readonly WayInfo[] = [
    { id: 'account', name: 'OpenCode', about: 'Free models from opencode.ai. You need no account and no key. There is a daily limit, and some of these models may use what you write to get better, so keep private things out.' },
    { id: 'key', name: 'OpenCode API', about: 'Uses an API key that you make at opencode.ai. You can choose from many models of different companies, and pay OpenCode for what your agents use.' }
  ]
  private plan = false
  private rooms = new Map<string, number>()

  constructor(private readonly folder: string) {}

  get small(): string {
    return `${this.plan ? go : zen}/gpt-6-luna`
  }

  async accepts(key: string): Promise<boolean | null> {
    const plan = await planOf(key)
    return plan === null ? null : plan !== 'wrong'
  }

  async look(key: string | null): Promise<ProviderState> {
    const plan = key ? await planOf(key) : 'none'
    if (plan === 'wrong') return { ready: false, account: 'OpenCode did not accept the API key.', models: [] }
    const engine = await this.start(this.folder, key)
    let all: Offer[]
    try {
      all = await engine.whole()
    } finally {
      await engine.close()
    }
    this.plan = plan === 'plan'
    const models = choices(all, key !== null, this.plan)
    for (const one of all) this.rooms.set(idOf(one), one.limit.context)
    if (!models.length) return { ready: false, account: 'OpenCode did not answer. Check your internet connection and try again.', models }
    return { ready: true, account: !key ? 'Uses the free models from opencode.ai. Keep private things out of them.' : this.plan ? 'Uses your API key and your OpenCode Go plan.' : 'Uses your API key.', models }
  }

  async *run(turn: Turn): AsyncGenerator<Step> {
    if (turn.signal.aborted) return
    if (!turn.key && !turn.files && !turn.tools.length) throw new ProviderTrouble('other', 'The free models of OpenCode only answer agents.')
    const [providerID, id] = [turn.model.slice(0, turn.model.indexOf('/')), turn.model.slice(turn.model.indexOf('/') + 1)]
    const model = { providerID, id, variant: turn.thinking ?? 'default' }
    const box = turn.terminal ?? null
    const commands = box ? new Commands(turn, box) : null
    const tools = [...turn.tools.map(offered), ...(commands ? [commands.tool()] : [])]
    const server = tools.length ? await TownServer.open(tools) : null
    let engine: Engine | null = null
    let whole = false
    const abort = (): void => {
      commands?.stop()
      void engine?.close()
    }
    turn.signal.addEventListener('abort', abort, { once: true })
    try {
      engine = await this.start(turn.folder, turn.key, configOf(turn, tools, this.rooms.get(turn.model)), box)
      if (turn.signal.aborted) return
      const now = engine
      const events = await now.events()
      const offer = (await now.whole(turn.model)).find((one) => idOf(one) === turn.model)
      if (!offer) throw new ProviderTrouble('model', 'OpenCode does not offer this model right now. Try again, or choose another one in App Settings.')
      now.dropKey()
      if (server) {
        await now.call('PUT', `experimental/mcp/${town}?${now.here}`, { config: { type: 'remote', url: server.url, headers: { authorization: `Bearer ${server.token}` }, codemode: false, timeout: { execution: 24 * 60 * 60_000, catalog: 20_000 } } })
      }
      const session = turn.session ?? (await now.call('POST', 'session', { agent, model, location: { directory: turn.folder } }) as { data: { id: string } }).data.id
      if (turn.session) await now.call('POST', `session/${session}/model`, { model })
      if (turn.keep) yield { type: 'session', id: session }
      const guard = new Guard(turn, (request, yes, why) => now.call('POST', `session/${session}/permission/${request}/reply`, { decision: yes ? 'once' : 'reject', ...(why && { message: why }) }))
      await now.call('POST', `session/${session}/prompt`, promptOf(turn.prompt, turn.pictures ?? [], offer.capabilities.input.includes('image')))
      yield* steps(events, { session, spent: turn.spent, budget: turn.budget, paid: turn.key !== null, guard, halt: () => now.call('POST', `session/${session}/interrupt`, undefined, 3000) })
      if (!turn.keep) await now.call('DELETE', `session/${session}`)
      whole = true
    } finally {
      turn.signal.removeEventListener('abort', abort)
      if (whole && !turn.signal.aborted) commands?.rest()
      else commands?.stop()
      server?.close()
      await engine?.close()
    }
  }

  async has(session: string, folder: string): Promise<boolean> {
    return await this.about(folder, async (engine) => {
      try {
        await engine.call('GET', `session/${session}`)
        return true
      } catch (error) {
        if (error instanceof Refused && error.status === 404) return false
        throw error
      }
    }) ?? false
  }

  async forget(session: string, folder: string): Promise<void> {
    await this.about(folder, (engine) => engine.call('DELETE', `session/${session}`))
  }

  private home(folder: string): string {
    return folder === this.folder ? join(folder, 'home') : join(dirname(folder), 'opencode')
  }

  private start(folder: string, key: string | null, config?: object, box: Start['box'] = null): Promise<Engine> {
    return Engine.start({ home: this.home(folder), cache: join(this.folder, 'cache'), folder, key, box, ...(config && { config }) })
  }

  private async about<T>(folder: string, ask: (engine: Engine) => Promise<T>): Promise<T | null> {
    if (!existsSync(this.home(folder))) return null
    const engine = await this.start(folder, null)
    try {
      return await ask(engine)
    } finally {
      await engine.close()
    }
  }
}
