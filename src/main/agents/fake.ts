import type { AgentProvider, ProviderState, Step, Turn } from './provider'

/** A stand-in for an AI service, for tests: `play` decides what every turn does. Never costs anything. */
export class FakeProvider implements AgentProvider {
  readonly name = 'Fake'
  readonly small = 'small'
  turns: Turn[] = []
  sessions = new Set<string>()
  state: ProviderState = { ready: true, account: 'Ready.', models: [{ id: 'small', name: 'Small', about: '', thinking: [{ id: 'low', name: 'Low' }] }] }

  constructor(private play: (turn: Turn, n: number) => AsyncIterable<Step>, readonly id = 'fake') {}

  look(): Promise<ProviderState> {
    return Promise.resolve(this.state)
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
