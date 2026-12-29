import { type Step, ProviderTrouble } from '../provider'
import type { Happening } from './engine'
import type { Guard } from './guard'
import { type Wrong, troubleOf } from './trouble'

export const roomFor = 100_000

interface Tokens { input: number; output: number; reasoning: number; cache: { read: number; write: number } }
export interface Talk { session: string; spent: number; budget: number; paid: boolean; guard: Pick<Guard, 'named' | 'called' | 'ended' | 'asked'>; halt: () => Promise<unknown> }

const number = (value: unknown): number => (typeof value === 'number' ? value : 0)

export async function* steps(events: AsyncIterable<Happening>, { session, spent, budget, paid, guard, halt }: Talk): AsyncGenerator<Step> {
  const used = { usd: 0, read: 0, cached: 0, written: 0 }
  let [total, held, said, finish] = [spent, 0, false, '']
  const count = (data: Record<string, unknown>): Tokens | null => {
    const tokens = data['tokens'] as Tokens | undefined
    used.usd += number(data['cost'])
    if (!tokens) return null
    used.read += tokens.input + tokens.cache.write
    used.cached += tokens.cache.read
    used.written += tokens.output + tokens.reasoning
    return tokens
  }
  const sum = function* (): Generator<Step> {
    yield { type: 'cost', ...used, total: Math.max(total, spent + used.usd) }
    if (held) yield { type: 'fill', fill: { used: held, size: roomFor } }
  }
  for await (const { type, data } of events) {
    if (data['sessionID'] !== session) continue
    switch (type) {
      case 'session.text.started': if (said) yield { type: 'text', text: '\n\n' }; break
      case 'session.text.delta':
        if (typeof data['delta'] !== 'string' || !data['delta']) break
        said = true
        yield { type: 'text', text: data['delta'] }
        break
      case 'session.tool.input.started': guard.named(data); break
      case 'session.tool.called': guard.called(data); break
      case 'session.tool.success': guard.ended(data, true); break
      case 'session.tool.failed': guard.ended(data, false); break
      case 'permission.asked': void guard.asked(data); break
      case 'session.usage.updated': total = number(data['cost']); break
      case 'session.compaction.ended':
        count(data)
        held = 0
        yield { type: 'compacted' }
        break
      case 'session.step.ended': {
        const tokens = count(data)
        if (tokens) held = tokens.input + tokens.cache.read + tokens.cache.write + tokens.output + tokens.reasoning
        finish = String(data['finish'])
        if (used.usd < budget || finish !== 'tool-calls') break
        await halt().catch(() => {})
        yield* sum()
        throw new ProviderTrouble('budget', 'This reached the most that one message may cost.')
      }
      case 'session.retry.scheduled': {
        const trouble = troubleOf(data['error'] as Wrong, paid)
        if (number(data['attempt']) < 3 && (trouble.trouble === 'busy' || trouble.trouble === 'offline')) break
        await halt().catch(() => {})
        yield* sum()
        throw trouble
      }
      case 'session.execution.succeeded':
        yield* sum()
        if (finish === 'content-filter' && !said) throw troubleOf({ type: 'provider.content-filter' }, paid)
        return
      case 'session.execution.interrupted': return
      case 'session.execution.failed':
        yield* sum()
        throw troubleOf(data['error'] as Wrong, paid)
    }
  }
  throw troubleOf({}, paid)
}
