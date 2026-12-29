import { randomUUID } from 'node:crypto'
import { type ChainView, chainLimits } from '../../shared/agent-events'
import type { Thread } from '../../shared/town'

/** An answer from another agent. `failed` means there is none, and the text says why. */
export interface Reply { from: string; name: string; text: string; failed: boolean }

/** One agent's part in a chain: the message it got, whom it asked, and what came back. */
export interface Job {
  agent: string
  chain: Chain
  /** Who asked for it. Null when it was you. */
  parent: Job | null
  /** How often the work was passed on to get here. */
  hops: number
  /** Where its answer goes. */
  where: Thread
  /** What the other agent asked for, or the channel messages it has to answer. */
  request: string
  asked: number[]
  /** What it was told at the start. For work that no conversation remembers. */
  brief: string
  /** What it did so far, in words, for the same reason. */
  past: string[]
  /** The parts it handed out and has no answer to yet. */
  open: Set<Job>
  /** Answers it has not read yet, and the names of those who were too late. */
  replies: Reply[]
  missing: string[]
  /** Answer even when there is nothing new, because the last answer broke off. */
  goOn: boolean
  /** Its first turn has started. Until then new messages of yours still fit in. */
  began: boolean
  over: boolean
  /** What it said last. */
  answer: string
}

export type Why = 'self' | 'back' | 'hops' | 'pair' | 'time' | 'cost'

const pairKey = (a: string, b: string): string => [a, b].sort().join('.')

/** Everything that started from one message of yours, and the one place that decides how far it may go. */
export class Chain {
  readonly id = randomUUID()
  readonly jobs = new Set<Job>()
  /** Limits you were told about already. */
  readonly told = new Set<Why>()
  spent = 0
  late = false
  over = false
  /** True as soon as the page knows about it. */
  shown = false
  private pairs = new Map<string, number>()
  private left: number
  private since: number | null = null
  private timer: NodeJS.Timeout | null = null
  private started = false
  private holds = 0

  constructor(readonly root: Thread, readonly budget: number, private ring: () => void, minutes: number = chainLimits.minutes) {
    this.left = minutes * 60_000
  }

  /** The clock starts with the first turn, not while everybody waits for a place. */
  start(): void {
    if (this.started) return
    this.started = true
    this.run()
  }

  /** The clock stands still while you are asked something. */
  hold(): void {
    if (this.holds++ || this.since === null) return
    this.left -= Date.now() - this.since
    this.halt()
  }

  release(): void {
    if (--this.holds === 0 && this.started) this.run()
  }

  end(): void {
    this.over = true
    this.halt()
  }

  /** Why an agent may not send this message, or null when it may. */
  refuse(job: Job, to: string): Why | null {
    if (to === job.agent) return 'self'
    if (to === job.parent?.agent) return 'back'
    if (this.late || this.over) return 'time'
    if (this.spent >= this.budget) return 'cost'
    if (job.hops >= chainLimits.hops) return 'hops'
    return (this.pairs.get(pairKey(job.agent, to)) ?? 0) >= chainLimits.pair ? 'pair' : null
  }

  sent(from: string, to: string): void {
    const key = pairKey(from, to)
    this.pairs.set(key, (this.pairs.get(key) ?? 0) + 1)
  }

  view(): ChainView {
    const waiting = [...this.jobs].filter((job) => job.open.size > 0).map((job) => ({ who: job.agent, on: [...new Set([...job.open].map((one) => one.agent))] }))
    return { id: this.id, root: this.root, waiting: this.over ? [] : waiting, over: this.over }
  }

  private run(): void {
    if (this.over || this.late) return
    this.since = Date.now()
    this.timer = setTimeout(() => {
      this.halt()
      this.late = true
      this.ring()
    }, Math.max(0, this.left))
  }

  private halt(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    this.since = null
  }
}

/** What the agent reads when a message was not sent. */
export function refusal(why: Why, name: string): string {
  switch (why) {
    case 'self': return 'Not sent: you cannot write to yourself.'
    case 'back': return `Not sent: ${name} asked you for this. Your answer goes to them by itself, so just write it.`
    case 'hops': return 'Not sent: this work was passed on too many times already. Do what you can yourself and say what is missing.'
    case 'pair': return `Not sent: you and ${name} wrote to each other often enough about this. Finish with what you have.`
    case 'time': return 'Not sent: the time for this is over. Finish with what you have.'
    case 'cost': return 'Not sent: this has cost as much as it may. Finish with what you have.'
  }
}

/** What you read in the chat. Null for something that is not worth a note. */
export function limitNote(why: Why, from: string, to: string, budget: number): string | null {
  switch (why) {
    case 'self': return null
    case 'back': return `${from} wanted to hand the work straight back to ${to}. That message was not sent.`
    case 'hops': return `Stopped passing this on: agents may hand the same work on ${chainLimits.hops} times. ${from} could not ask ${to}.`
    case 'pair': return `Stopped going back and forth: ${from} and ${to} wrote to each other ${chainLimits.pair} times about this.`
    case 'time': return `The ${chainLimits.minutes} minutes for this are over. ${from} finishes with what is there.`
    case 'cost': return `Stopped: this reached your limit of $${budget.toFixed(2)} for one message. You can change the limit in App Settings.`
  }
}
