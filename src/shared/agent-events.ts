import type { Model, Thread, Time } from './town'

/**
 * What an agent is doing right now, in words that fit every AI service. Nothing here may know which
 * service an agent uses.
 */
export type AgentStatus = 'idle' | 'queued' | 'thinking' | 'tool' | 'needs_user' | 'error' | 'done'

/** What an agent does with files. */
export type FileDoing = 'read' | 'write' | 'edit' | 'search' | 'list'
/**
 * Everything an agent does: things with files, writing to another agent, looking through its memories, saving,
 * changing or forgetting one, adding a rule to its instructions, using a skill, writing or removing one, using its
 * browser, and searching the web or reading a page without it.
 */
export type Doing = FileDoing | 'message' | 'recall' | 'remember' | 'change' | 'forget' | 'rule' | 'skill' | 'learn' | 'unlearn' | 'run' | 'browse' | 'use' | 'signin' | 'manual' | 'web' | 'page'

export type Trouble = 'signin' | 'limit' | 'busy' | 'offline' | 'model' | 'billing' | 'steps' | 'refused' | 'budget' | 'other'

/** What an agent works on: where its answer goes, where you started it all, and which agent asked for it. */
export interface Task { where: Thread; root: Thread; from: string | null }

export type AgentEvent =
  | { type: 'start'; task: Task }
  | { type: 'status'; status: AgentStatus }
  | { type: 'text_delta'; text: string }
  /** The answer is complete and saved. It comes on its own, as a new message. */
  | { type: 'message_done' }
  | { type: 'tool_use'; name: Doing; label: string }
  /** `text` is what an agent wants to write, and `why` a sentence about why you are asked. */
  | { type: 'permission_request'; request: string; name: Doing; label: string; text?: string; why?: string }
  | { type: 'permission_done'; request: string }
  | { type: 'command_started'; id: string; command: string }
  | { type: 'command_done'; id: string; code: number | null }
  | { type: 'running'; commands: Running[] }
  | { type: 'error'; trouble: Trouble; text: string }

export interface Running { id: string; command: string }
export interface TerminalReady { own: boolean; full: boolean; why: string }

interface Deed { name: Doing; label: string }
const mostDeeds = 3
/** Everything about an agent's turn that is not saved yet. */
export interface Live {
  task: Task | null
  status: AgentStatus
  text: string
  tool: Deed | null
  /** What it did before that, newest last. Commands are not here, because the chat keeps those as messages. */
  deeds: Deed[]
  asks: { request: string; name: Doing; label: string; text?: string; why?: string }[]
  error: { trouble: Trouble; text: string } | null
  running: Running[]
}
const quiet: Live = { task: null, status: 'idle', text: '', tool: null, deeds: [], asks: [], error: null, running: [] }
/** The list after the agent goes on to something else. */
const past = ({ tool, deeds }: Live, next?: Deed): Deed[] =>
  !tool || tool.name === 'run' || (tool.name === next?.name && tool.label === next.label) ? deeds : [...deeds, tool].slice(-mostDeeds)

/** The turn after one more event. Null when there is nothing left to show. Main and the page both use it. */
export function follow(live: Live | null | undefined, event: AgentEvent): Live | null {
  const now = live ?? quiet
  switch (event.type) {
    case 'start': return { ...quiet, running: now.running, task: event.task }
    case 'status':
      if (event.status === 'idle' || event.status === 'done') return now.running.length ? { ...quiet, running: now.running } : null
      return { ...now, status: event.status, ...(event.status === 'thinking' && { tool: null, deeds: past(now) }), error: event.status === 'error' ? now.error : null }
    case 'text_delta': return { ...now, text: now.text + event.text }
    case 'message_done': return { ...now, text: '', tool: null, deeds: [] }
    case 'tool_use': return { ...now, tool: { name: event.name, label: event.label }, deeds: past(now, event) }
    case 'permission_request': return { ...now, asks: [...now.asks, { request: event.request, name: event.name, label: event.label, ...(event.text !== undefined && { text: event.text }), ...(event.why && { why: event.why }) }] }
    case 'permission_done': return { ...now, asks: now.asks.filter((ask) => ask.request !== event.request) }
    case 'command_started': return { ...now, tool: { name: 'run', label: event.command }, deeds: past(now) }
    case 'command_done': return { ...now, tool: now.tool?.name === 'run' ? null : now.tool, deeds: [] }
    case 'running': return event.commands.length || now.status !== 'idle' ? { ...now, running: event.commands } : null
    case 'error': return { ...quiet, running: now.running, task: now.task, status: 'error', error: { trouble: event.trouble, text: event.text } }
  }
}

/** One choice in a list, such as a thinking level. */
export interface Choice { id: string; name: string }
export interface ModelChoice extends Choice {
  about: string
  /** The thinking levels it has. Empty when it has none to choose. */
  thinking: Choice[]
}

export const ways = ['account', 'key'] as const
export type Way = (typeof ways)[number]
export interface WayInfo { id: Way; name: string; about: string; need: string; pay: string; models: string; careful?: string }
export interface Joined { ok: boolean; text: string }

/** An AI service as the settings show it. */
export interface ProviderInfo extends Choice {
  ready: boolean
  /** A plain sentence: how you are signed in, or what is missing. */
  account: string
  /** Whether an API key was given: kept encrypted on disk, or only until the app closes. */
  key: 'none' | 'saved' | 'session'
  /** What the user connected. Null means nothing may be used. */
  way: Way | null
  ways: readonly WayInfo[]
  models: ModelChoice[]
}

/** Everything that started from one message of yours, while it goes on. */
export interface ChainView {
  id: string
  root: Thread
  /** Agents that asked others and wait for them. */
  waiting: { who: string; on: string[] }[]
  over: boolean
}
/** An agent goes somewhere because of its work. `from` walks to `to`, takes the answer of `from` home to `to`, or goes to the channel `to`. */
export interface Walk { from: string; to: string; purpose: 'deliver' | 'return' | 'meeting' }

/** How full a conversation is, in tokens. At `size` it is summed up. */
export interface Fill { used: number; size: number }
export interface Sum { answers: number; tokens: number; usd: number }
/** One limit of the plan you are signed in with. `left` is in percent, and `resets` is when it is full again. */
export interface PlanLimit { provider: string; name: string; short: string; left: number; resets: number | null }
/** How many days of use the app can show. */
export const usageDays = 60
/** `days` starts with the oldest day and ends with today. */
export interface UsageReport { days: Sum[]; agents: Record<string, Sum> }

/** One line of an agent's activity list. `other` is another agent, when there is one. */
export interface Activity { id: number; at: number; kind: 'asked' | 'was_asked' | 'answered' | 'got_reply' | 'stopped' | 'remembered' | 'forgot' | 'used_skill' | 'saved_skill' | 'removed_skill' | 'ran'; other: { id: string; name: string } | null; channel: string | null; why: string }

/** The town's own choices. An agent can have others. `budget` is the most one message of yours may cost, in dollars. */
export interface Settings { model: Model; thinking: string; atOnce: number; budget: number; opens: 'last' | Time; text: TextSize; picture: Picture; view: View; list: ListSize; groups: Group[] }

/** The only place that names a model. Everything else comes from the service itself. */
export const newSettings = (): Settings => ({ model: { provider: 'claude', id: 'sonnet' }, thinking: 'medium', atOnce: 3, budget: 1, opens: 'last', text: 'normal', picture: 'auto', view: 'world', list: 'full', groups: [] })
export const textSizes = { normal: 1, large: 1.15, larger: 1.3 }
export type TextSize = keyof typeof textSizes
export const textNames = Object.keys(textSizes) as TextSize[]
export const pictures = ['auto', 'low', 'high'] as const
export type Picture = (typeof pictures)[number]
/** The two ways to look at your agents. */
export const views = ['world', 'messages'] as const
export type View = (typeof views)[number]
/** The list of the Messages view, with names or only pictures. */
export const listSizes = ['full', 'icons'] as const
export type ListSize = (typeof listSizes)[number]
/** A group in the chat list, with the ids of its agents and channels. `shut` is whether it is folded. */
export interface Group { name: string; chats: string[]; shut: boolean }
export const groupLimits = { groups: 50, chats: 1000 }
export const atOnceLimits = { least: 1, most: 10 }
export const budgetLimits = { least: 0.1, most: 20 }
/** How far agents may go with one message of yours. `pair` is how often one may ask the same other one. */
export const chainLimits = { hops: 4, minutes: 10, pair: 2 }
