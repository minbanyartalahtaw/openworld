import { randomUUID } from 'node:crypto'
import { type AgentEvent, type Doing, type Live, follow } from '../../shared/agent-events'
import type { Message } from '../../shared/town'
import type { Store } from '../store'
import { judge, shortPath } from './permissions'
import { type Act, ProviderTrouble } from './provider'
import type { Providers } from './providers'
import { goOnPrompt, systemPrompt, turnPrompt } from './prompt'
import { Slots } from './slots'

/** How often the model may be called for one answer, so an agent never runs forever. */
export const maxSteps = 40
/** How many of the newest messages a new conversation can look back on. */
const lookBack = 60
/** Text is sent to the page in pieces of this many milliseconds. */
const beat = 40

/** An agent that is answering, or waiting to. */
interface Work {
  id: number
  agent: string
  stop: AbortController
  text: string
  /** Text the page does not have yet. */
  unsent: string
  timer: NodeJS.Timeout | null
  /** The conversation this turn is in, as soon as it has a name, and the newest message it includes. */
  session: { provider: string; id: string } | null
  last: number
  /** Answer even when there is no new message, because the last answer broke off. */
  goOn: boolean
  /** True while it takes one of the places for working agents. */
  placed: boolean
  asks: number
  /** Something new was written while it was busy. */
  again: boolean
  /** Saved and finished. Whatever still arrives is ignored. */
  closed: boolean
  over: Promise<void>
}

/** Runs the agents: one turn each, only so many at once, and everything they say and do goes to the page. */
export class Runner {
  private works = new Map<string, Work>()
  private lives = new Map<string, Live>()
  private asks = new Map<string, (yes: boolean) => void>()
  private slots: Slots
  private turns = 0

  constructor(private store: Store, private providers: Providers, private emit: (agent: string, event: AgentEvent) => void, private app: string) {
    this.slots = new Slots(store.settings.load().atOnce)
  }

  /** Saves what you wrote and answers it, now or after what the agent is doing. */
  send(agent: string, text: string): { message: Message; turn: number } {
    const message = this.store.addMessage({ kind: 'agent', id: agent }, { who: 'player', name: 'You', text })
    return { message, turn: this.wake(agent, false) }
  }

  retry(agent: string): void {
    this.store.agents.brief(agent) // Throws when there is no such agent.
    this.wake(agent, true)
  }

  stop(agent: string): void {
    const work = this.works.get(agent)
    if (work) work.again = false
    work?.stop.abort()
  }

  answer(request: string, allow: boolean): void {
    this.asks.get(request)?.(allow)
  }

  /** The agent forgets the conversation. The messages stay in the chat. */
  async fresh(agent: string): Promise<void> {
    await this.halt([agent])
    const { talk } = this.store.agents.brief(agent)
    const last = this.store.messagesSince(agent, 0, 1).at(-1)?.id ?? 0
    this.store.agents.keepTalk(agent, { session: null, heard: last, since: last })
    this.tell(agent, { type: 'status', status: 'idle' })
    if (talk.session) await this.providers.get(talk.session.provider)?.forget(talk.session.id, this.store.agents.workspace(agent)).catch(() => {})
  }

  live(): [string, Live][] {
    return [...this.lives]
  }

  resize(atOnce: number): void {
    this.slots.resize(atOnce)
  }

  /** Stops agents and waits until they are really done, for example before their folders move. */
  async halt(agents: string[]): Promise<void> {
    await Promise.all(agents.map(async (agent) => {
      this.stop(agent)
      await this.works.get(agent)?.over
    }))
  }

  /** Clears what was shown about agents that are about to go, such as an old error. */
  drop(agents: string[]): void {
    for (const agent of agents) if (this.lives.has(agent)) this.tell(agent, { type: 'status', status: 'idle' })
  }

  /** The app closes: saves what was said so far, at once. */
  close(): void {
    for (const work of this.works.values()) {
      if (work.text) this.finish(work, true)
      work.closed = true
      work.stop.abort()
    }
  }

  private wake(agent: string, goOn: boolean): number {
    const busy = this.works.get(agent)
    if (busy) {
      busy.again = true
      return busy.id
    }
    const work: Work = {
      id: ++this.turns, agent, stop: new AbortController(), text: '', unsent: '', timer: null, session: null, last: 0,
      goOn, placed: false, asks: 0, again: false, closed: false, over: Promise.resolve()
    }
    this.works.set(agent, work)
    // An old error is over now, also on the page.
    this.lives.delete(agent)
    work.over = this.work(work)
    return work.id
  }

  private async work(work: Work): Promise<void> {
    try {
      do {
        work.again = false
        if (!await this.enter(work)) {
          this.tell(work.agent, { type: 'status', status: 'idle' })
          break
        }
        await this.turn(work)
        this.exit(work)
      } while (work.again && !work.stop.signal.aborted)
    } catch (error) {
      console.error('An agent stopped working', work.agent, error)
      if (!work.closed) this.tell(work.agent, { type: 'error', trouble: 'other', text: 'Something went wrong in the app. Please try again.' })
    } finally {
      this.exit(work)
      this.works.delete(work.agent)
      // Written after Stop was pressed, while the old turn was still ending.
      if (work.again && !work.closed) this.wake(work.agent, false)
    }
  }

  /** Takes one of the places for working agents. */
  private async enter(work: Work): Promise<boolean> {
    if (this.slots.full) this.tell(work.agent, { type: 'status', status: 'queued' })
    work.placed = await this.slots.take(work.stop.signal)
    return work.placed
  }

  private exit(work: Work): void {
    if (work.placed) this.slots.leave()
    work.placed = false
  }

  /** One question to the service and its whole answer. */
  private async turn(work: Work): Promise<void> {
    const { agent, stop: { signal } } = work
    const { store, providers } = this
    Object.assign(work, { text: '', unsent: '', session: null, last: 0 })
    const from = Date.now()
    let end = 'done'
    this.tell(agent, { type: 'status', status: 'thinking' })
    try {
      const { name, instructions, mind, talk } = store.agents.brief(agent)
      const settings = store.settings.load()
      const model = mind.model ?? settings.model
      const provider = providers.get(model.provider)
      if (!provider) throw new ProviderTrouble('model', 'The AI service of this agent is not in this version of the app. Choose another model in its settings.')
      const folder = store.agents.workspace(agent)
      const known = talk.session?.provider === provider.id && await provider.has(talk.session.id, folder) ? talk.session.id : null
      const messages = store.messagesSince(agent, known ? talk.heard : talk.since, lookBack)
      const asked = turnPrompt(messages, talk.heard, !known) ?? (work.goOn && known ? { text: goOnPrompt(messages, talk.heard), last: talk.heard } : null)
      work.goOn = false
      if (!asked) return this.tell(agent, { type: 'status', status: 'idle' })
      work.last = asked.last
      const steps = provider.run({
        folder, prompt: asked.text, model: model.id, session: known, steps: maxSteps, key: await providers.key(provider.id), signal,
        system: systemPrompt({ name, instructions, app: this.app, today: new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }),
        thinking: await providers.thinking(model, mind.thinking ?? settings.thinking),
        check: (act) => judge(folder, act, (path) => store.works.isYours(agent, folder, path)),
        ask: (act) => this.ask(work, act.kind, this.label(folder, act)),
        started: (act) => {
          this.tell(agent, { type: 'tool_use', name: act.kind, label: this.label(folder, act) })
          this.tell(agent, { type: 'status', status: 'tool' })
          this.claim(work, folder, act)
        },
        done: (act, ok) => {
          this.settle(work, folder, act, ok)
          this.tell(agent, { type: 'status', status: 'thinking' })
        }
      })
      for await (const step of steps) {
        if (work.closed) return
        if (signal.aborted) break
        if (step.type === 'session') work.session = { provider: provider.id, id: step.id }
        else this.say(work, step.text)
      }
      if (signal.aborted) throw new Error('Stopped')
      this.finish(work, false)
      this.tell(agent, { type: 'status', status: 'done' })
    } catch (error) {
      if (work.closed) return
      if (signal.aborted) {
        end = 'stopped'
        this.finish(work, true)
        return this.tell(agent, { type: 'status', status: 'idle' })
      }
      const trouble = error instanceof ProviderTrouble ? error : new ProviderTrouble('other', 'Something went wrong while answering. Please try again.')
      end = trouble.trouble
      if (error !== trouble) console.error('A turn failed', agent, error instanceof Error ? error.name : '')
      // What was written before it broke off is worth keeping, and then the agent has also heard the question.
      if (work.text) this.finish(work, true)
      work.again = false
      this.tell(agent, { type: 'error', trouble: trouble.trouble, text: trouble.message })
    } finally {
      if (!work.closed) store.logEvent(agent, 'turn', { ms: Date.now() - from, end })
    }
  }

  /** Saves the answer and where the conversation is. */
  private finish(work: Work, stopped: boolean): void {
    const { agent, session, last } = work
    const text = work.text.trim() || (stopped ? '' : 'Done.')
    const { name, talk } = this.store.agents.brief(agent)
    const message = this.store.addMessage({ kind: 'agent', id: agent }, { who: agent, name, text }, stopped)
    if (session) this.store.agents.keepTalk(agent, { ...talk, session, heard: Math.max(last, talk.heard) })
    work.text = ''
    this.tell(agent, { type: 'message_done', message })
  }

  private say(work: Work, text: string): void {
    work.text += text
    work.unsent += text
    work.timer ??= setTimeout(() => this.flush(work), beat)
  }

  private flush(work: Work): void {
    if (work.timer) clearTimeout(work.timer)
    work.timer = null
    const text = work.unsent
    work.unsent = ''
    if (text && !work.closed) this.pass(work.agent, { type: 'text_delta', text })
  }

  private tell(agent: string, event: AgentEvent): void {
    const work = this.works.get(agent)
    if (work) this.flush(work)
    this.pass(agent, event)
  }

  private pass(agent: string, event: AgentEvent): void {
    const live = follow(this.lives.get(agent), event)
    if (live) this.lives.set(agent, live)
    else this.lives.delete(agent)
    this.emit(agent, event)
  }

  /** Asks the user and waits. Meanwhile somebody else may work. */
  private async ask(work: Work, name: Doing, label: string): Promise<boolean> {
    const { agent, stop: { signal } } = work
    if (signal.aborted) return false
    const request = randomUUID()
    if (work.asks++ === 0) this.exit(work)
    this.tell(agent, { type: 'permission_request', request, name, label })
    this.tell(agent, { type: 'status', status: 'needs_user' })
    const yes = await new Promise<boolean>((resolve) => {
      this.asks.set(request, resolve)
      signal.addEventListener('abort', () => resolve(false), { once: true })
    })
    this.asks.delete(request)
    if (signal.aborted) return false
    this.tell(agent, { type: 'permission_done', request })
    if (--work.asks > 0) return yes
    if (!await this.enter(work)) return false
    this.tell(agent, { type: 'status', status: 'thinking' })
    return yes
  }

  private label(folder: string, act: Act): string {
    const verdict = judge(folder, act, () => false)
    const path = verdict.go === 'no' ? '' : shortPath(folder, verdict.file)
    return act.kind === 'search' || act.kind === 'list' ? path : path || act.path
  }

  /** Files the agent is making right now, so they count as its own when they are there. */
  private making = new Set<string>()
  private claim(work: Work, folder: string, act: Act): void {
    if (act.kind !== 'write' && act.kind !== 'edit') return
    const path = this.label(folder, act)
    if (this.store.works.knows(work.agent, path) || !this.store.works.isYours(work.agent, folder, path)) this.making.add(`${work.agent}/${path}`)
  }
  private settle(work: Work, folder: string, act: Act, ok: boolean): void {
    const path = this.label(folder, act)
    if (this.making.delete(`${work.agent}/${path}`) && ok && !work.closed) this.store.works.keep(work.agent, folder, path)
  }
}
