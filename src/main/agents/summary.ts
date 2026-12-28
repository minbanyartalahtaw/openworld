import type { Message } from '../../shared/town'
import type { Store } from '../store'
import { newest, pileUp } from './channels'
import type { AgentProvider } from './provider'
import { summaryPrompt, summarySystem, talk } from './prompt'
import type { Providers } from './providers'

export const longest = 1500

/** Sums up the older messages of a channel when enough have piled up. Nobody ever waits for it. */
export class Summaries {
  private busy = new Map<string, AbortController>()

  constructor(private store: Store, private providers: Providers) {}

  /** `provider` is the service of the channel's lead. Answers true when there is a new summary. */
  async renew(channel: string, provider: AgentProvider, folder: string): Promise<boolean> {
    const { store } = this
    const thread = { kind: 'channel', id: channel } as const
    if (this.busy.has(channel) || !store.channels.has(channel)) return false
    const before = store.records.summary(channel)
    if (store.countSince(thread, before?.upTo ?? 0) < pileUp) return false
    const said = store.messagesSince(thread, before?.upTo ?? 0, 400).filter((m: Message) => m.who !== 'note')
    const older = said.slice(0, -newest)
    const upTo = older.at(-1)?.id
    if (!upTo) return false
    const access = await this.providers.access(provider.id).catch(() => null)
    if (!access || this.busy.has(channel)) return false
    const stop = new AbortController()
    this.busy.set(channel, stop)
    const from = Date.now()
    let text = ''
    try {
      const steps = provider.run({
        folder, system: summarySystem(longest), prompt: summaryPrompt(before?.text ?? '', talk(older, (who) => store.agents.nameOf(who) ?? 'an agent', 40_000)),
        model: provider.small, thinking: null, session: null, keep: false, spent: 0, files: false, tools: [], budget: 0.1, steps: 1,
        key: access.key, signal: stop.signal,
        check: () => ({ go: 'no', why: 'Only write the summary.' }), ask: () => Promise.resolve(false), started: () => {}, done: () => {}
      })
      for await (const step of steps) {
        if (stop.signal.aborted) return false
        if (step.type === 'text') text += step.text
        if (step.type === 'cost') store.records.use({ agent: null, message: null, chain: null, kind: 'summary', provider: provider.id, model: provider.small, read: step.read, cached: step.cached, written: step.written, usd: step.usd, ms: Date.now() - from })
      }
      // The channel may be gone by now.
      if (stop.signal.aborted || !text.trim() || !store.channels.has(channel)) return false
      store.records.keepSummary(channel, upTo, text.trim().slice(0, longest))
      return true
    } catch (error) {
      if (!stop.signal.aborted) console.error('No summary for', channel, error instanceof Error ? error.name : '')
      return false
    } finally {
      this.busy.delete(channel)
    }
  }

  close(): void {
    for (const stop of this.busy.values()) stop.abort()
  }
}
