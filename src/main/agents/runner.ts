import { randomUUID } from 'node:crypto'
import { basename, dirname } from 'node:path'
import { isDeepStrictEqual, stripVTControlCharacters } from 'node:util'
import { type AgentEvent, type ChainView, type Doing, type Fill, type Live, follow } from '../../shared/agent-events'
import type { IpcEvent, IpcEvents } from '../../shared/ipc'
import { type Message, type Sending, type Terminal, type Thread, limits, pairOf, stepsOf } from '../../shared/town'
import { type Store, shared } from '../store'
import { newTalk, talkVersion } from '../store/checks'
import { BadSkill, type Loose, clearLoose, gatherLoose, lookAt, looseIn } from '../store/skills'
import { Chain, type Job, type Why, limitNote, refusal } from './chains'
import { leadOf, room } from './channels'
import { secret } from './private'
import { type Reach, type Spot, judge, spotOf } from './permissions'
import { againPrompt, askedPrompt, chatPrompt, forgotPrompt, goOnPrompt, heardText, leadPrompt, repliesPrompt, systemPrompt } from './prompt'
import { endFamily, endFamilyNow } from './processes'
import { type Act, type AgentProvider, type Background, type Output, ProviderTrouble, type RunAct, type Step, type Tool } from './provider'
import type { Providers } from './providers'
import { Slots } from './slots'
import { Summaries } from './summary'
import { type Access, Terminals, tidy } from './terminal'
import { messageTool, ownTools, stopTool } from './tools'
import { browseTools, type Pages, type Seat } from './browse'
import { askExa, webTools } from './web'

const lastLines = 200
/** How many of the newest messages a new conversation can look back on. */
const lookBack = 60
/** Text is sent to the page in pieces of this many milliseconds. */
const beat = 40

/** Tells the page something. */
export type Emit = <E extends IpcEvent>(event: E, payload: IpcEvents[E]) => void

/** An agent at work: one turn of one job, or the wait for a place to do it. */
interface Run {
  job: Job
  stop: AbortController
  text: string
  /** Text the page does not have yet. */
  unsent: string
  timer: NodeJS.Timeout | null
  /** The conversation this turn is in, as soon as it has a name, and the newest message it includes. */
  session: { provider: string; id: string } | null
  last: number
  cost: Extract<Step, { type: 'cost' }> | null
  fill: Fill | null
  used: { provider: string; model: string }
  from: number
  /** The agent read a file, or words of other agents, in this turn. */
  mixed: boolean
  /** The words this turn answers: the user's newest messages, or what another agent asked. */
  wish: string
  /** Forgotten memories that it hears about in this turn. */
  forgot: string[]
  /** True while it takes one of the places for working agents. */
  placed: boolean
  asks: number
  commands: Map<string, { from: number; yours: [string, string, Set<string> | null][] }>
  /** Saved and finished. Whatever still arrives is ignored. */
  closed: boolean
  over: Promise<void>
}

const kept = ({ place }: Spot): boolean => place === 'own' || place === 'shared'

function lastOf(text: string): string {
  const lines = stripVTControlCharacters(text).split('\n').map((line) => line.slice(line.trimEnd().lastIndexOf('\r') + 1).trimEnd())
  while (lines.length && !lines[0]) lines.shift()
  while (lines.length && !lines.at(-1)) lines.pop()
  return lines.slice(-lastLines).join('\n').slice(-limits.output)
}

/** Your own chat with an agent is one long conversation. All other work gets only the text it needs. */
const isChat = (job: Job): boolean => !job.parent && job.chain.root.kind === 'agent'
/** There is more to do after this turn: answers to wait for, or to read. */
const goesOn = (job: Job): boolean => job.open.size + job.replies.length + job.missing.length > 0

/**
 * Runs the agents. Every message of yours starts a chain of jobs; an agent does one job at a time,
 * only so many agents work at once, and nobody ever waits for another agent while taking a place.
 */
export class Runner {
  private runs = new Map<string, Run>()
  private queues = new Map<string, Job[]>()
  private chains = new Set<Chain>()
  /** What was not answered because of an error, by chat, for “Try again” and for the next message. */
  private failed = new Map<string, Job>()
  private lives = new Map<string, Live>()
  private asks = new Map<string, (yes: boolean) => void>()
  private declined = new Map<string, Set<string>>()
  private slots: Slots
  private summaries: Summaries
  private closing = false
  private running = new Map<string, Map<object, Background[]>>()
  private readonly start = randomUUID()
  private marked = new Set<string>()

  constructor(private store: Store, private providers: Providers, private emit: Emit, private app: string, readonly terminals = new Terminals(dirname(store.shared)), private pages: Pages | null = null) {
    this.slots = new Slots(store.settings.load().atOnce)
    this.summaries = new Summaries(store, providers)
  }

  /** Saves what you wrote to an agent and answers it, now or after what the agent is doing. */
  send(agent: string, text: string, files: Sending[] = []): Message {
    const root = { kind: 'agent', id: agent } as const
    const message = this.store.say(root, text, files)
    this.begin(root, agent, message)
    return message
  }

  /** Saves what you wrote in a channel. Only its lead answers. */
  sendToChannel(channel: string, text: string, files: Sending[] = []): Message {
    const lead = leadOf(this.store.channels.show(channel))
    if (!lead) throw new Error('This channel has no members')
    const root = { kind: 'channel', id: channel } as const
    const message = this.store.say(root, text, files)
    this.begin(root, lead, message)
    return message
  }

  /** Tries again in an agent's chat or in a channel. */
  retry(id: string): void {
    if (this.store.channels.has(id)) {
      const lead = leadOf(this.store.channels.show(id))
      if (lead && this.failed.has(id)) this.begin({ kind: 'channel', id }, lead, null)
      return
    }
    this.store.agents.brief(id) // Throws when there is no such agent.
    this.begin({ kind: 'agent', id }, id, null)
  }

  /** Ends everything you started in this chat, and what the agent is doing for others right now. */
  stop(id: string): void {
    const busy = [...this.runs.values()].filter((run) => run.job.chain.root.id === id).map((run) => run.job.agent)
    for (const agent of new Set([id, ...busy])) void this.sweep(agent)
    for (const chain of [...this.chains]) {
      if (chain.root.id !== id) continue
      const silent = ![...this.runs.values()].some((run) => run.job.chain === chain && !run.job.parent)
      this.endChain(chain)
      if (silent) this.note(chain.root, 'You stopped this.')
    }
    const job = this.runs.get(id)?.job
    if (job) this.cancel(job, `The user stopped ${this.nameOf(id)}.`)
  }

  async stopCommand(agent: string, id: string): Promise<boolean> {
    const found = this.background(agent).find((one) => one.id === id)
    await found?.stop()
    return Boolean(found)
  }

  private background(agent: string): Background[] {
    return [...this.running.get(agent)?.values() ?? []].flat()
  }

  private mark = (agent: string): string => `${agent}.${this.start}`

  private async sweep(agent: string): Promise<void> {
    if (this.marked.has(agent)) await endFamily(this.mark(agent))
  }

  answer(request: string, allow: boolean): void {
    this.asks.get(request)?.(allow)
  }

  /** The agent forgets the conversation. The messages stay in the chat. */
  async fresh(agent: string): Promise<void> {
    await this.quit(agent, `The user stopped ${this.nameOf(agent)}.`)
    const { store } = this
    const chat = { kind: 'agent', id: agent } as const
    const { name, talk } = store.agents.brief(agent)
    const last = store.messagesSince(chat, 0, 1).at(-1)?.id ?? 0
    store.agents.keepTalk(agent, { ...newTalk(), heard: last, since: last })
    this.failed.delete(agent)
    this.tell(agent, { type: 'status', status: 'idle' })
    if (last) this.note(chat, `${name} has forgotten everything above this line.`)
    if (talk.session) await this.providers.get(talk.session.provider)?.forget(talk.session.id, store.agents.workspace(agent)).catch(() => {})
  }

  live(): { agents: [string, Live][]; chains: ChainView[] } {
    return { agents: [...this.lives], chains: [...this.chains].filter((chain) => chain.shown).map((chain) => chain.view()) }
  }

  resize(atOnce: number): void {
    this.slots.resize(atOnce)
  }

  /** Stops agents and waits until they are really done, for example before their folders move. */
  async halt(agents: string[]): Promise<void> {
    await Promise.all(agents.map((agent) => this.quit(agent, `${this.nameOf(agent)} has left the town.`)))
  }

  /** Ends everything that goes on in a channel that is about to go. */
  haltChannel(channel: string): void {
    for (const chain of [...this.chains]) if (chain.root.id === channel) this.endChain(chain)
    this.failed.delete(channel)
  }

  /** Clears what was shown about agents that are about to go, such as an old error. */
  drop(agents: string[]): void {
    for (const agent of agents) {
      this.failed.delete(agent)
      if (this.lives.has(agent)) this.tell(agent, { type: 'status', status: 'idle' })
    }
  }

  /** The app closes: saves what was said so far, at once. */
  close(): void {
    for (const run of this.runs.values()) {
      if (run.text) this.finish(run, true)
      run.closed = true
      run.stop.abort()
    }
    for (const chain of this.chains) {
      if (chain.view().waiting.length) this.note(chain.root, 'The app was closed before everybody had answered.')
      chain.end()
    }
    this.closing = true
    for (const agent of this.marked) endFamilyNow(this.mark(agent))
    for (const agent of this.marked) if (this.store.agents.has(agent)) tidy(this.store.agents.workspace(agent))
    this.terminals.close()
    this.summaries.close()
  }

  // ---- Chains and jobs ----

  /** Starts a chain, or adds to one that has not begun. `message` is null when you only want to try again. */
  private begin(root: Thread, agent: string, message: Message | null): void {
    const early = [this.runs.get(agent)?.job, ...this.queue(agent)].find((job) => job && !job.began && !job.over && !job.parent && job.chain.root.id === root.id)
    const left = this.failed.get(root.id)
    this.failed.delete(root.id)
    const chain = early?.chain ?? new Chain(root, this.store.settings.load().budget, () => this.late(chain))
    const job = early ?? this.job(agent, chain, null, root)
    if (left) Object.assign(job, { request: left.request, asked: left.asked, past: left.past, replies: left.replies, missing: left.missing })
    if (message) {
      job.request += (job.request && '\n\n') + heardText(message)
      job.asked.push(message.id)
    }
    job.goOn ||= !message
    if (early) return
    this.chains.add(chain)
    this.enqueue(job)
  }

  private job(agent: string, chain: Chain, parent: Job | null, where: Thread): Job {
    const job: Job = {
      agent, chain, parent, where, hops: parent ? parent.hops + 1 : 0, request: '', asked: [], brief: '', past: [],
      open: new Set(), replies: [], missing: [], goOn: false, began: false, over: false, answer: ''
    }
    chain.jobs.add(job)
    return job
  }

  private queue(agent: string): Job[] {
    return this.queues.get(agent) ?? []
  }

  private enqueue(job: Job): void {
    this.queues.set(job.agent, [...this.queue(job.agent), job])
    this.serve(job.agent)
  }

  /** Lets an agent do its next job. You come first, then the others in the order they asked. */
  private serve(agent: string): void {
    if (this.closing || this.runs.has(agent)) return
    const queue = this.queue(agent)
    const job = queue.find(isChat) ?? queue[0]
    if (!job) return
    this.queues.set(agent, queue.filter((one) => one !== job))
    const run: Run = {
      job, stop: new AbortController(), text: '', unsent: '', timer: null, session: null, last: 0, cost: null, fill: null,
      used: { provider: '', model: '' }, from: Date.now(), mixed: false, wish: '', forgot: [], placed: false, asks: 0, commands: new Map(), closed: false, over: Promise.resolve()
    }
    this.runs.set(agent, run)
    run.over = this.work(run)
  }

  private async work(run: Run): Promise<void> {
    const { job } = run
    const { agent } = job
    try {
      this.tell(agent, { type: 'start', task: { where: job.where, root: job.chain.root, from: job.parent?.agent ?? null } })
      if (await this.enter(run)) await this.turn(run)
      else if (!run.closed) this.tell(agent, { type: 'status', status: 'idle' })
      // Before the place is free, or the next agent would start and spend more.
      const { chain } = job
      if (!run.closed && !job.over && chain.spent >= chain.budget && (job.parent || goesOn(job))) this.overBudget(chain, agent)
    } catch (error) {
      console.error('An agent stopped working', agent, error)
      if (!run.closed) {
        this.cancel(job, 'Something went wrong in the app.')
        this.tell(agent, { type: 'error', trouble: 'other', text: 'Something went wrong in the app. Please try again.' })
      }
    } finally {
      this.exit(run)
      this.runs.delete(agent)
    }
    if (this.closing || run.closed) return
    this.after(job)
    this.serve(agent)
  }

  /** What comes after a turn: more work, or the answer goes to who asked for it. */
  private after(job: Job): void {
    const { chain } = job
    if (job.over) return
    if (job.open.size) return this.changed(chain)
    if (goesOn(job)) return this.enqueue(job)
    if (job.parent) this.deliver(job, job.answer, false)
    else {
      this.endChain(chain)
      if (chain.root.kind === 'channel') void this.sumUp(chain.root.id)
    }
  }

  /** The answer wakes the agent that asked, as soon as it has all of them. */
  private deliver(job: Job, text: string, failed: boolean): void {
    const { agent, chain, parent } = job
    if (!parent) return
    job.over = true
    chain.jobs.delete(job)
    if (!parent.open.delete(job)) return
    const channel = chain.root.kind === 'channel' ? chain.root.id : null
    parent.replies.push({ from: agent, name: this.nameOf(agent), text, failed })
    if (failed) this.note(job.where, `${this.nameOf(agent)} could not answer. ${text}`)
    else {
      this.store.records.add({ agent, kind: 'message_sent', other: parent.agent, chain: chain.id, channel, reply: true })
      this.store.records.add({ agent: parent.agent, kind: 'message_received', other: agent, chain: chain.id, channel, reply: true })
    }
    if (!channel) this.emit('agent:walk', { from: agent, to: parent.agent, purpose: 'return' })
    this.changed(chain)
    if (!parent.open.size && this.runs.get(parent.agent)?.job !== parent) this.enqueue(parent)
  }

  /** Takes a job and everything it handed out away from the agents. */
  private remove(job: Job): void {
    for (const part of job.open) this.remove(part)
    job.over = true
    job.chain.jobs.delete(job)
    this.queues.set(job.agent, this.queue(job.agent).filter((one) => one !== job))
    const run = this.runs.get(job.agent)
    if (run?.job === job) run.stop.abort()
  }

  /** Ends one job early. Who asked for it hears why. */
  private cancel(job: Job, why: string): void {
    if (job.over) return
    if (!job.parent) return this.endChain(job.chain)
    this.remove(job)
    this.deliver(job, why, true)
  }

  private endChain(chain: Chain): void {
    if (chain.over) return
    for (const job of [...chain.jobs]) this.remove(job)
    chain.end()
    this.chains.delete(chain)
    this.changed(chain)
  }

  /** Stops an agent for good: its chat, and what it does for others. */
  private async quit(agent: string, why: string): Promise<void> {
    const over = this.runs.get(agent)?.over
    const swept = this.sweep(agent)
    for (const chain of [...this.chains]) {
      if (chain.root.id === agent) this.endChain(chain)
      for (const job of [...chain.jobs]) if (job.agent === agent) this.cancel(job, why)
    }
    await Promise.all([over, swept])
    await this.sweep(agent)
  }

  /** The time is over: whoever has not answered is stopped, and the first agent finishes with what it has. */
  private late(chain: Chain): void {
    const root = [...chain.jobs].find((job) => !job.parent)
    if (!root?.open.size) return
    root.missing = [...root.open].map((job) => this.nameOf(job.agent))
    for (const job of root.open) this.remove(job)
    root.open.clear()
    this.limit(root, 'time', null)
    this.changed(chain)
    if (this.runs.get(root.agent)?.job !== root) this.enqueue(root)
  }

  private overBudget(chain: Chain, agent: string): void {
    const root = [...chain.jobs].find((job) => !job.parent)
    if (root) this.limit(root, 'cost', null, agent)
    this.endChain(chain)
  }

  /** Tells you once about each limit a chain has reached. */
  private limit({ agent, chain }: Job, why: Why, to: string | null, by = agent): void {
    if (chain.told.has(why)) return
    const text = limitNote(why, this.nameOf(by), to ? this.nameOf(to) : '', chain.budget)
    if (!text) return
    chain.told.add(why)
    this.note(chain.root, text)
    this.store.records.add({ agent: by, kind: 'chain_stopped', other: to, chain: chain.id, channel: chain.root.kind === 'channel' ? chain.root.id : null, why })
  }

  private changed(chain: Chain): void {
    const view = chain.view()
    if (!chain.shown && !view.waiting.length) return
    chain.shown = true
    this.emit('chain:event', view)
  }

  /** Writes something in a chat that nobody said. */
  private note(thread: Thread, text: string): void {
    if (thread.kind === 'channel' ? !this.store.channels.has(thread.id) : thread.kind === 'agent' && !this.store.agents.has(thread.id)) return
    this.emit('message:added', { thread, message: this.store.addMessage(thread, { who: 'note', name: '', text }) })
  }

  private nameOf(agent: string): string {
    return this.store.agents.nameOf(agent) ?? 'The agent'
  }

  // ---- Messages between agents ----

  /** The agents somebody can write to while doing this job. Not who asked for it, and in a channel only its members. */
  private others({ agent, parent, chain: { root } }: Job): { id: string; name: string; about: string }[] {
    const members = root.kind === 'channel' && this.store.channels.has(root.id) ? this.store.channels.show(root.id).members : null
    return this.store.agents.people().filter((one) => one.id !== agent && one.id !== parent?.agent && (root.kind !== 'channel' || members?.includes(one.id)))
  }

  /** `message_agent`: hands a part of the work to another agent. Answers at once. */
  private async hand(run: Run, wanted: string, text: string): Promise<{ ok: boolean; text: string }> {
    const { job, stop: { signal } } = run
    const { agent, chain } = job
    const { store } = this
    const no = (why: string) => ({ ok: false, text: why })
    const to = store.agents.find(wanted)
    const others = this.others(job)
    if (!to || (to !== agent && to !== job.parent?.agent && !others.some((one) => one.id === to))) {
      return no(`Not sent: there is no agent called "${wanted}"${chain.root.kind === 'channel' ? ' in this channel' : ''}. You can write to: ${others.map((one) => one.name).join(', ')}.`)
    }
    const refused = (): string | null => {
      if (signal.aborted || job.over || !store.agents.has(to)) return 'Not sent: this work was stopped.'
      const why = chain.refuse(job, to)
      if (why) this.limit(job, why, to)
      return why && refusal(why, this.nameOf(to))
    }
    const before = refused()
    if (before) return no(before)
    const { name, asksFirst } = store.agents.brief(agent)
    this.tell(agent, { type: 'tool_use', name: 'message', label: this.nameOf(to) })
    this.tell(agent, { type: 'status', status: 'tool' })
    if (asksFirst && !await this.ask(run, 'message', this.nameOf(to), { text })) return no('Not sent: the user said no. Do not try it again; finish without it.')
    // Things may have changed while the question was open.
    const now = refused()
    if (now) return no(now)

    const channel = chain.root.kind === 'channel' ? chain.root.id : null
    const part = this.job(to, chain, job, channel ? chain.root : pairOf(agent, to))
    const message = store.addMessage(part.where, { who: agent, name, text }, { to, chain: chain.id })
    part.request = text
    part.asked = [message.id]
    job.open.add(part)
    job.past.push(`You asked ${this.nameOf(to)}: ${text}`)
    chain.sent(agent, to)
    store.records.add({ agent, kind: 'message_sent', other: to, chain: chain.id, channel })
    store.records.add({ agent: to, kind: 'message_received', other: agent, chain: chain.id, channel })
    this.emit('message:added', { thread: part.where, message })
    this.emit('agent:walk', channel ? { from: to, to: channel, purpose: 'meeting' } : { from: agent, to, purpose: 'deliver' })
    this.tell(agent, { type: 'status', status: 'thinking' })
    this.changed(chain)
    this.enqueue(part)
    return { ok: true, text: `Sent to ${this.nameOf(to)}. Their answer will come to you as a new message.` }
  }

  /** Makes a new summary of a channel when it is time for one. Nobody waits for it. */
  private async sumUp(channel: string): Promise<void> {
    if (this.closing || !this.store.channels.has(channel)) return
    const lead = leadOf(this.store.channels.show(channel))
    if (!lead) return
    const { provider } = this.mindOf(lead)
    const service = this.providers.get(provider)
    if (service) await this.summaries.renew(channel, service, this.store.agents.workspace(lead))
  }

  // ---- One turn ----

  private mindOf(agent: string): { provider: string; id: string } {
    return this.store.agents.brief(agent).mind.model ?? this.store.settings.load().model
  }

  /** Takes one of the places for working agents. */
  private async enter(run: Run): Promise<boolean> {
    if (this.slots.full) this.tell(run.job.agent, { type: 'status', status: 'queued' })
    run.placed = await this.slots.take(run.stop.signal)
    return run.placed
  }

  private exit(run: Run): void {
    if (run.placed) this.slots.leave()
    run.placed = false
  }

  /** What to send to the service. Null when there is nothing to answer. */
  private async prompt(run: Run, provider: AgentProvider, folder: string): Promise<{ text: string; session: string | null; spent: number; pictures: number[] } | null> {
    const { store } = this
    const { job } = run
    const { agent, chain: { root }, replies, missing, goOn } = job
    const answers = replies.length || missing.length ? repliesPrompt(replies, missing) : null
    if (isChat(job)) {
      const { talk } = store.agents.brief(agent)
      const session = talk.session?.provider === provider.id && talk.version === talkVersion && await provider.has(talk.session.id, folder) ? talk.session.id : null
      const messages = store.messagesSince(root, session ? talk.heard : talk.since, lookBack)
      const asked = chatPrompt(messages, talk.heard, !session, answers) ?? (goOn && session ? { text: goOnPrompt(messages, talk.heard), last: talk.heard, fresh: [] } : null)
      run.last = asked?.last ?? 0
      const yours = (list: Message[]): Message[] => list.filter(({ who }) => who === 'player')
      const fresh = yours(messages).filter(({ id }) => id > talk.heard)
      run.wish = (fresh.length ? fresh : yours(store.messagesSince(root, talk.since, lookBack)).slice(-1)).map(({ text }) => text).join('\n')
      run.forgot = talk.forgot
      return asked && { text: forgotPrompt(talk.forgot) + asked.text, session, spent: session ? talk.cost : 0, pictures: asked.fresh }
    }
    run.wish = job.request
    const around = root.kind === 'channel' ? room(store, root.id, agent, job.asked) : null
    job.brief ||= job.parent ? askedPrompt(this.nameOf(job.parent.agent), job.request, around) : leadPrompt(around!, job.request)
    return { text: answers || job.past.length ? againPrompt(job.brief, job.past, answers ?? 'Your last answer broke off. Please go on.') : job.brief, session: null, spent: 0, pictures: job.asked }
  }

  /** One question to the service and its whole answer. */
  private async turn(run: Run): Promise<void> {
    const { job, stop: { signal } } = run
    const { agent, chain } = job
    const { store, providers } = this
    let end = 'done'
    const read = { replies: job.replies, missing: job.missing }
    const been = job.past.length
    let clean = (): void => {}
    this.tell(agent, { type: 'status', status: 'thinking' })
    run.from = Date.now()
    chain.start()
    job.began = true
    try {
      const { name, instructions, mind, terminal, browser, saves } = store.agents.brief(agent)
      const settings = store.settings.load()
      const model = mind.model ?? settings.model
      const provider = providers.get(model.provider)
      if (!provider) throw new ProviderTrouble('model', 'The AI provider of this agent is not in this version of the app. Choose another model in its settings.')
      run.used = { provider: provider.id, model: model.id }
      const { key } = await providers.access(provider.id)
      const folder = store.agents.workspace(agent)
      const asked = await this.prompt(run, provider, folder)
      Object.assign(job, { goOn: false, replies: [], missing: [] })
      if (!asked) return this.tell(agent, { type: 'status', status: 'idle' })
      const others = this.others(job)
      const pictures = store.pictures(asked.pictures)
      run.mixed = pictures.length > 0 || !isChat(job) || been > 0 || read.replies.length > 0
      const access = await this.access(agent, terminal)
      const own = folder
      clean = () => {
        gatherLoose(own)
        if (access.mode === 'own') tidy(own)
      }
      if (access.mode !== 'off') this.marked.add(agent)
      if (!this.background(agent).length) clean()
      const box = access.mode === 'off' ? null : await this.terminals.box(access.mode, this.mark(agent), access.seen, access.guard, access.temp, [own, store.shared], access.guard.mine)
      const fork = asked.session !== null && this.background(agent).length > 0
      const token = {}
      const reach = (): Reach => ({
        own, shared: store.shared, terminal: this.current(agent, terminal, access),
        skills: store.listSkills(agent).filter((one) => one.on).map(({ place, id }) => ({ id, folder: store.skills(place).folder(id) }))
      })
      const steps = provider.run({
        folder, prompt: asked.text, pictures, model: model.id, session: asked.session, spent: fork ? 0 : asked.spent, fork, terminal: box, keep: isChat(job), files: true,
        budget: Math.max(0.01, chain.budget - chain.spent), steps: stepsOf(terminal), key, signal,
        background: (list) => this.keepRunning(agent, token, list, provider, folder, () => run.session?.id ?? null, clean),
        system: systemPrompt({
          name, instructions, app: this.app, model: await providers.nameOf(model), others, inChannel: chain.root.kind === 'channel', saves, access, browser: browser && this.pages !== null, running: this.background(agent), forOther: job.parent !== null, shared: store.shared,
          memories: store.agents.memory(agent).essential(), skills: store.listSkills(agent).filter((one) => one.on),
          today: new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
        }),
        tools: [...(others.length ? [messageTool((to, text) => this.hand(run, to, text))] : []), ...(box ? [stopTool((id) => this.stopCommand(agent, id))] : []), ...this.ownTools(run, browser)],
        thinking: await providers.thinking(model, mind.thinking ?? settings.thinking),
        check: (act) => judge(reach(), act, (spot) => kept(spot) && store.works.isYours(this.ownerOf(agent, spot), spot.root, spot.path)),
        ask: (act) => {
          const verdict = judge(reach(), act, () => true)
          const why = verdict.go === 'no' ? undefined : verdict.why
          return this.ask(run, act.kind, this.label(reach(), act), { ...(act.kind === 'run' && { text: act.command }), ...(why && { why }) })
        },
        started: (act) => {
          if (act.kind === 'run') return this.commandStarted(run, act)
          if (act.kind === 'read' || act.kind === 'search') run.mixed = true
          this.tell(agent, { type: 'tool_use', name: act.kind, label: this.label(reach(), act) })
          this.tell(agent, { type: 'status', status: 'tool' })
          this.claim(run, reach(), act)
        },
        done: (act, ok, output) => {
          if (act.kind === 'run') return this.commandDone(run, act, terminal, output)
          this.settle(run, reach(), act, ok)
          this.tell(agent, { type: 'status', status: 'thinking' })
        }
      })
      for await (const step of steps) {
        if (run.closed) return
        if (signal.aborted) break
        this.take(run, provider.id, step)
      }
      if (isChat(job)) await this.keepSkills(run)
      if (run.closed) return
      if (signal.aborted) throw new Error('Stopped')
      if (read.replies.length || read.missing.length) job.past.splice(been, 0, repliesPrompt(read.replies, read.missing))
      this.finish(run, false)
      this.tell(agent, { type: 'status', status: 'done' })
    } catch (error) {
      if (run.closed) return
      if (signal.aborted) {
        end = 'stopped'
        this.finish(run, true)
        return this.tell(agent, { type: 'status', status: 'idle' })
      }
      const trouble = error instanceof ProviderTrouble ? error : new ProviderTrouble('other', 'Something went wrong while answering. Please try again.')
      end = trouble.trouble
      if (error !== trouble) console.error('A turn failed', agent, error instanceof Error ? error.name : '')
      // Nothing it was told gets lost: “Try again” reads it once more.
      job.replies = [...read.replies, ...job.replies]
      job.missing = [...read.missing, ...job.missing]
      // What was written before it broke off is worth keeping, and then the agent has also heard the question.
      const text = run.text.trim()
      if (text) {
        this.finish(run, true)
        job.past.push(`You wrote: ${text}`)
      } else this.spend(run, null)
      this.failure(job, trouble)
    } finally {
      if (!this.background(agent).length) clean()
      if (!run.closed) store.logEvent(agent, 'turn', { ms: Date.now() - run.from, end })
    }
  }

  private async access(agent: string, { mode, see }: Terminal): Promise<Access> {
    const { store, terminals } = this
    const skills = store.listSkills(agent).filter((one) => one.on).map(({ place, id }) => store.skills(place).folder(id))
    const temp = mode === 'off' ? '' : terminals.temp(agent)
    const guard = terminals.guard([store.agents.workspace(agent), store.shared, ...skills, ...(temp ? [temp] : [])])
    if (mode === 'off') return { mode, why: '', seen: [], guard, temp }
    const ready = await terminals.ready()
    if (!ready[mode]) return { mode: 'off', why: `You cannot use the terminal: it does not work on this computer yet. Tell the user this: ${ready.why}`, seen: [], guard, temp }
    return { mode, why: '', seen: mode === 'own' ? see : [], guard, temp }
  }

  private current(agent: string, before: Terminal, access: Access): Access {
    if (!this.store.agents.has(agent)) return { ...access, mode: 'off' }
    const { mode, see } = this.store.agents.brief(agent).terminal
    return mode === before.mode && isDeepStrictEqual(see, before.see) ? access : { ...access, mode: 'off', why: 'The user has just changed what you may do in the terminal. Stop here; the change counts from the next message on.' }
  }

  private keepRunning(agent: string, token: object, list: Background[], provider: AgentProvider, folder: string, session: () => string | null, clean: () => void): void {
    const all = this.running.get(agent) ?? new Map<object, Background[]>()
    if (list.length) all.set(token, list)
    else all.delete(token)
    if (all.size) this.running.set(agent, all)
    else this.running.delete(agent)
    if (this.closing) return
    this.pass(agent, { type: 'running', commands: this.background(agent).map(({ id, command }) => ({ id, command })) })
    if (list.length || !this.store.agents.has(agent)) return
    if (!all.size && !this.runs.has(agent)) clean()
    const old = session()
    const now = this.store.agents.brief(agent).talk.session?.id
    if (old && now && old !== now && !this.runs.has(agent)) void provider.forget(old, folder).catch(() => {})
  }

  private commandStarted(run: Run, act: RunAct): void {
    const { agent } = run.job
    const { works, agents } = this.store
    const own = agents.workspace(agent)
    run.commands.set(act.id, { from: Date.now(), yours: [[agent, own, works.yours(agent, own)], [shared, this.store.shared, works.yours(shared, this.store.shared)]] })
    this.tell(agent, { type: 'command_started', id: act.id, command: act.command })
    this.tell(agent, { type: 'status', status: 'tool' })
  }

  private commandDone(run: Run, act: RunAct, { mode }: Terminal, output: Output = { text: '', code: null, background: null }): void {
    const { job, commands } = run
    const { agent, where, chain } = job
    const { store } = this
    const mine = commands.get(act.id)
    if (!mine || run.closed) return
    commands.delete(act.id)
    run.mixed = true
    for (const [owner, folder, yours] of mine.yours) store.works.keepNew(owner, folder, yours, agent)
    const ms = Date.now() - mine.from
    const { code } = output
    const hosts = [...new Set([...act.command.matchAll(/\bhttps?:\/\/(?:[^\s/@]*@)?([\w.-]+)/g)].map(([, host]) => host ?? ''))].slice(0, 10).join(' ')
    store.logEvent(agent, 'command_ran', { from: mine.from, ms, mode, ...(code !== null && { code }), ...(output.background && { background: 1 }), ...(hosts && { hosts }) })
    const ran = { command: act.command.slice(0, limits.command), output: lastOf(output.text), code, ms }
    const thread = where
    if (thread.kind !== 'channel' || store.channels.has(thread.id)) {
      this.emit('message:added', { thread, message: store.addMessage(thread, { who: 'note', name: this.nameOf(agent), text: `Ran ${act.command.slice(0, limits.line)}` }, { chain: chain.id, ran }) })
    }
    this.tell(agent, { type: 'command_done', id: act.id, code })
    this.tell(agent, { type: 'status', status: 'thinking' })
  }

  private failure(job: Job, { trouble, message }: ProviderTrouble): void {
    const { agent, chain } = job
    if (trouble === 'budget') {
      this.tell(agent, { type: 'status', status: 'idle' })
      return this.overBudget(chain, agent)
    }
    if (job.parent) {
      this.tell(agent, { type: 'status', status: 'idle' })
      return this.cancel(job, message)
    }
    this.failed.set(chain.root.id, job)
    this.endChain(chain)
    this.tell(agent, { type: 'error', trouble, text: message })
  }

  private take(run: Run, provider: string, step: Step): void {
    const { job } = run
    switch (step.type) {
      case 'session': run.session = { provider, id: step.id }; break
      case 'text': this.say(run, step.text); break
      case 'cost':
        run.cost = step
        job.chain.spent += step.usd
        break
      case 'fill': run.fill = step.fill; break
      case 'compacted': if (isChat(job)) this.note(job.where, 'Older messages were summed up here to make room. The chat keeps them.')
    }
  }

  /** Saves the answer and where the conversation is. */
  private finish(run: Run, stopped: boolean): void {
    const { job, session, last } = run
    const { agent, where, parent, chain } = job
    const { store } = this
    const more = goesOn(job)
    const said = run.text.trim().slice(0, parent ? limits.answer : undefined)
    const text = said || (stopped || more ? '' : 'Done.')
    run.text = ''
    if (isChat(job)) {
      const { talk } = store.agents.brief(agent)
      if (session) store.agents.keepTalk(agent, {
        ...talk, session, heard: Math.max(last, talk.heard), cost: run.cost?.total ?? talk.cost, fill: run.fill ?? talk.fill,
        version: talkVersion, forgot: talk.forgot.filter((one) => !run.forgot.includes(one))
      })
      if (run.fill) this.emit('chat:filled', { id: agent, fill: run.fill })
    }
    job.answer = text
    if (said && !stopped) job.past.push(`You wrote: ${said}`)
    // Half an answer for another agent is not worth a message, and neither is an empty one before the others have answered.
    const post = parent ? text && (stopped || !more) : text || stopped
    this.tell(agent, { type: 'message_done' })
    if (!post) return this.spend(run, null)
    this.spend(run, (used) => store.addMessage(where, { who: agent, name: this.nameOf(agent), text }, { stopped, to: parent?.agent ?? null, chain: chain.id }, used))
    if (!stopped && !more) this.pay()
  }

  private pay(): void {
    try {
      this.emit('burn:changed', this.store.burn.earn())
    } catch (error) {
      console.error('The Burn was not saved', error)
    }
  }

  /** Writes down what a turn used, with its message when it has one. */
  private spend(run: Run, add: ((used?: Parameters<Store['addMessage']>[3]) => Message) | null): void {
    const { cost, job, used, from } = run
    run.cost = null
    const use = cost && { agent: job.agent, ...used, read: cost.read, cached: cost.cached, written: cost.written, usd: cost.usd, ms: Date.now() - from }
    if (add) this.emit('message:added', { thread: job.where, message: add(use ?? undefined) })
    else if (use) this.store.records.use({ ...use, message: null, chain: job.chain.id, kind: 'answer' })
  }

  private say(run: Run, text: string): void {
    run.text += text
    run.unsent += text
    run.timer ??= setTimeout(() => this.flush(run), beat)
  }

  private flush(run: Run): void {
    if (run.timer) clearTimeout(run.timer)
    run.timer = null
    const text = run.unsent
    run.unsent = ''
    if (text && !run.closed) this.pass(run.job.agent, { type: 'text_delta', text })
  }

  private tell(agent: string, event: AgentEvent): void {
    const run = this.runs.get(agent)
    if (run) this.flush(run)
    this.pass(agent, event)
  }

  private pass(agent: string, event: AgentEvent): void {
    const live = follow(this.lives.get(agent), event)
    if (live) this.lives.set(agent, live)
    else this.lives.delete(agent)
    this.emit('agent:event', { id: agent, event })
  }

  /** Asks the user and waits. Meanwhile somebody else may work, and the chain's clock stands still. */
  private async ask(run: Run, name: Doing, label: string, more: { text?: string; why?: string } = {}): Promise<boolean> {
    const { job: { agent, chain }, stop: { signal } } = run
    if (signal.aborted) return false
    const request = randomUUID()
    if (run.asks++ === 0) this.exit(run)
    chain.hold()
    this.tell(agent, { type: 'permission_request', request, name, label, ...more })
    this.tell(agent, { type: 'status', status: 'needs_user' })
    const yes = await new Promise<boolean>((resolve) => {
      this.asks.set(request, resolve)
      signal.addEventListener('abort', () => resolve(false), { once: true })
    })
    this.asks.delete(request)
    chain.release()
    if (signal.aborted) return false
    this.tell(agent, { type: 'permission_done', request })
    if (--run.asks > 0) return yes
    if (!await this.enter(run)) return false
    this.tell(agent, { type: 'status', status: 'thinking' })
    return yes
  }

  private async keepSkills(run: Run): Promise<void> {
    const { job: { agent, where, chain }, stop: { signal } } = run
    const { store } = this
    if (signal.aborted || !store.agents.has(agent)) return
    const workspace = store.agents.workspace(agent)
    const own = store.skills(agent)
    const seen = this.declined.get(agent) ?? new Set<string>()
    this.declined.set(agent, seen)
    const failed = (name: string, why: string): void => this.note(where, `The skill “${name}” was not saved. ${why}`)
    const found: Loose[] = []
    try {
      for (const folder of looseIn(workspace)) {
        try {
          const one = lookAt(folder)
          if (seen.has(one.print) || found.some(({ print }) => print === one.print)) continue
          if (!secret([one.name, one.about, one.text].join('\n'))) found.push(one)
          else {
            seen.add(one.print)
            failed(one.name, 'It seems to have a password or a key in it.')
          }
        } catch (error) {
          if (!(error instanceof BadSkill)) throw error
          if (!seen.has(folder)) failed(basename(folder), error.message)
          seen.add(folder)
        }
      }
      if (!found.length) return
      const text = found.map(({ name, about, text }) => `${found.length > 1 ? `${name}\n` : ''}${about}\n\n${text}`).join('\n\n———\n\n')
      const why = found.flatMap(({ name, warnings }) => [...(own.find(name) ? ['It replaces the version it has now.'] : []), ...warnings].map((line) => (found.length > 1 ? `${name}: ${line}` : line))).join(' ')
      const yes = await this.ask(run, 'learn', found.map(({ name }) => name).join(', '), { text, ...(why && { why }) })
      if (run.closed || signal.aborted || !store.agents.has(agent)) return
      if (!yes) return found.forEach(({ print }) => seen.add(print))
      const saved = found.filter((one) => {
        try {
          const id = own.take(one)
          if (id) store.toggleSkill(agent, agent, id, true)
          return id !== null
        } catch (error) {
          failed(one.name, error instanceof BadSkill ? error.message : 'That did not work.')
          seen.add(one.print)
          return false
        }
      })
      clearLoose(workspace)
      if (!saved.length) return
      for (let n = 0; n < saved.length; n++) store.records.add({ agent, kind: 'skill_saved', chain: chain.id })
      this.note(where, `Saved ${saved.length > 1 ? 'the skills' : 'the skill'} ${saved.map(({ name }) => `“${name}”`).join(', ')}.`)
      this.emit('skills:changed', { owner: agent })
    } catch (error) {
      console.error('Skills could not be saved', agent, error instanceof Error ? error.name : '')
    }
  }

  /** What a run lets the agent do about itself: its memories, its rules and its skills. */
  private ownTools(run: Run, browser: boolean): Tool[] {
    const { job } = run
    const { agent } = job
    const { store } = this
    const tools = ownTools({
      store, agent, name: this.nameOf(agent), forOther: job.parent !== null,
      mixed: () => run.mixed,
      stopped: () => run.closed || run.stop.signal.aborted || job.over || !store.agents.has(agent),
      doing: (name, label) => {
        this.tell(agent, { type: 'tool_use', name, label })
        this.tell(agent, { type: 'status', status: 'tool' })
      },
      ask: (name, label, text, why) => this.ask(run, name, label, { text, ...(why && { why }) }),
      note: (text) => this.note(job.where, text),
      log: (kind) => store.records.add({ agent, kind, chain: job.chain.id }),
      changed: (what) => {
        if (what === 'memory') this.emit('memory:changed', { agent })
        else if (what === 'skills') this.emit('skills:changed', { owner: agent })
        else this.emit('agent:instructions', { id: agent, instructions: store.agents.brief(agent).instructions })
      }
    })
    const { pages } = this
    let stuck = false
    const seat: Omit<Seat, 'agent' | 'pages'> = {
      wish: () => run.wish, stuck: () => stuck,
      signal: run.stop.signal, mix: () => { run.mixed = true },
      doing: (name, label) => {
        this.tell(agent, { type: 'tool_use', name, label })
        this.tell(agent, { type: 'status', status: 'tool' })
      },
      ask: (name, label, text, why) => this.ask(run, name, label, { text, ...(why && { why }) })
    }
    tools.push(...webTools({ ...seat, find: askExa, browser: browser && pages !== null, fail: () => { stuck = true } }))
    if (browser && pages) {
      if (isChat(job)) pages.hand(agent, 'agent')
      tools.push(...browseTools({ ...seat, agent, pages }).map((tool) => ({ ...tool, call: async (input: Record<string, unknown>) => store.agents.brief(agent).browser ? tool.call(input) : { ok: false, text: 'The user has just turned your browser off. Say so.' } })))
    }
    return tools.map((tool) => ({
      ...tool,
      call: async (input) => {
        try {
          return await tool.call(input)
        } catch (error) {
          console.error('A tool failed', agent, tool.name, error instanceof Error ? error.name : '')
          return { ok: false, text: 'That did not work, and nothing was changed.' }
        } finally {
          if (!run.closed && !run.stop.signal.aborted) this.tell(agent, { type: 'status', status: 'thinking' })
        }
      }
    }))
  }

  /** Files in the shared folder belong to all agents together. */
  private ownerOf = (agent: string, { place }: Spot): string => (place === 'shared' ? shared : agent)
  private label(reach: Reach, act: Act): string {
    if (act.kind === 'run') return ''
    const label = spotOf(reach, act.path)?.label ?? ''
    return act.kind === 'search' || act.kind === 'list' ? label : label || act.path
  }

  /** Files an agent is making right now, so they count as its own when they are there. */
  private making = new Set<string>()
  private claim({ job: { agent } }: Run, reach: Reach, act: Act): void {
    const spot = act.kind === 'write' || act.kind === 'edit' ? spotOf(reach, act.path) : null
    if (!spot || !kept(spot)) return
    const owner = this.ownerOf(agent, spot)
    if (this.store.works.knows(owner, spot.path) || !this.store.works.isYours(owner, spot.root, spot.path)) this.making.add(`${agent} ${owner}/${spot.path}`)
  }
  private settle({ job: { agent }, closed }: Run, reach: Reach, act: Act, ok: boolean): void {
    const spot = act.kind === 'run' ? null : spotOf(reach, act.path)
    if (!spot || !kept(spot)) return
    const owner = this.ownerOf(agent, spot)
    if (this.making.delete(`${agent} ${owner}/${spot.path}`) && ok && !closed) this.store.works.keep(owner, spot.root, spot.path, agent)
  }
}
