import type { PlanLimit, WayInfo } from '../../shared/agent-events'
import type { AgentProvider, ProviderState, Step, Turn } from './provider'

/** A stand-in for an AI service, for tests: `play` decides what every turn does. Never costs anything. */
export class FakeProvider implements AgentProvider {
  readonly name = 'Fake'
  readonly small = 'small'
  readonly ways: readonly WayInfo[] = [{ id: 'account', name: 'Fake account', about: 'For tests.', need: 'Nothing', pay: 'Nothing', models: 'Fake' }, { id: 'key', name: 'Fake API', about: 'For tests.', need: 'Any key', pay: 'Nothing', models: 'Fake' }]
  accepted: boolean | null = true
  looks: (string | null)[] = []
  turns: Turn[] = []
  sessions = new Set<string>()
  state: ProviderState = { ready: true, account: 'Ready.', models: [{ id: 'small', name: 'Small', about: '', thinking: [{ id: 'low', name: 'Low' }] }] }

  constructor(private play: (turn: Turn, n: number) => AsyncIterable<Step>, readonly id = 'fake') {}

  accepts(): Promise<boolean | null> {
    return Promise.resolve(this.accepted)
  }

  look(key: string | null): Promise<ProviderState> {
    this.looks.push(key)
    return Promise.resolve(this.state)
  }

  left(): Promise<PlanLimit[]> {
    return Promise.resolve([{ provider: this.id, name: 'This week', short: 'Week', left: 80, resets: null }])
  }

  run(turn: Turn): AsyncIterable<Step> {
    this.turns.push(turn)
    return this.play(turn, this.turns.length)
  }

  has(session: string): Promise<boolean> {
    return Promise.resolve(this.sessions.has(session))
  }

  forget(session: string): Promise<void> {
    this.sessions.delete(session)
    return Promise.resolve()
  }
}
