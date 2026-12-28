import type { Message, Model } from './town'

/**
 * What an agent is doing right now, in words that fit every AI service. Nothing here may know which
 * service an agent uses.
 */
export type AgentStatus = 'idle' | 'queued' | 'thinking' | 'tool' | 'needs_user' | 'error' | 'done'

/** What an agent does with its files. */
export type Doing = 'read' | 'write' | 'edit' | 'search' | 'list'

export type Trouble = 'signin' | 'limit' | 'busy' | 'offline' | 'model' | 'billing' | 'steps' | 'refused' | 'other'

export type AgentEvent =
  | { type: 'status'; status: AgentStatus }
  | { type: 'text_delta'; text: string }
  /** The answer is complete and saved. */
  | { type: 'message_done'; message: Message }
  | { type: 'tool_use'; name: Doing; label: string }
  | { type: 'permission_request'; request: string; name: Doing; label: string }
  | { type: 'permission_done'; request: string }
  | { type: 'error'; trouble: Trouble; text: string }

/** Everything about an agent's turn that is not saved yet. */
export interface Live {
  status: AgentStatus
  text: string
  tool: { name: Doing; label: string } | null
  asks: { request: string; name: Doing; label: string }[]
  error: { trouble: Trouble; text: string } | null
}
const quiet: Live = { status: 'idle', text: '', tool: null, asks: [], error: null }

/** The turn after one more event. Null when there is nothing left to show. Main and the page both use it. */
export function follow(live: Live | null | undefined, event: AgentEvent): Live | null {
  const now = live ?? quiet
  switch (event.type) {
    case 'status':
      if (event.status === 'idle' || event.status === 'done') return null
      return { ...now, status: event.status, tool: event.status === 'thinking' ? null : now.tool, error: event.status === 'error' ? now.error : null }
    case 'text_delta': return { ...now, text: now.text + event.text }
    case 'message_done': return { ...now, text: '', tool: null }
    case 'tool_use': return { ...now, tool: { name: event.name, label: event.label } }
    case 'permission_request': return { ...now, asks: [...now.asks, { request: event.request, name: event.name, label: event.label }] }
    case 'permission_done': return { ...now, asks: now.asks.filter((ask) => ask.request !== event.request) }
    case 'error': return { ...quiet, status: 'error', error: { trouble: event.trouble, text: event.text } }
  }
}

/** One choice in a list, such as a thinking level. */
export interface Choice { id: string; name: string }
export interface ModelChoice extends Choice {
  about: string
  /** The thinking levels it has. Empty when it has none to choose. */
  thinking: Choice[]
}

/** An AI service as the settings show it. */
export interface ProviderInfo extends Choice {
  ready: boolean
  /** A plain sentence: how you are signed in, or what is missing. */
  account: string
  /** Whether an API key was given: kept encrypted on disk, or only until the app closes. */
  key: 'none' | 'saved' | 'session'
  models: ModelChoice[]
}

/** The town's own choices. An agent can have others. */
export interface Settings { model: Model; thinking: string; atOnce: number }

/** The only place that names a model. Everything else comes from the service itself. */
export const newSettings = (): Settings => ({ model: { provider: 'claude', id: 'sonnet' }, thinking: 'medium', atOnce: 3 })
export const atOnceLimits = { least: 1, most: 10 }
