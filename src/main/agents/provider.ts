import type { Doing, ModelChoice, Trouble } from '../../shared/agent-events'

/**
 * The line between the town and the AI services. Claude, Codex, Hermes, Pi or a local model each get
 * one `AgentProvider`; the rest of the app only knows what is in this file.
 */

/** Something an agent wants to do with a file or folder. */
export interface Act { kind: Doing; path: string; pattern?: string }

/** The answer to an `Act`. `file` is the real, checked path: a provider must use it instead of what the model wrote. */
export type Verdict = { go: 'yes' | 'ask'; file: string } | { go: 'no'; why: string }

/** One answer to one or more messages. */
export interface Turn {
  /** The only folder the agent works in. */
  folder: string
  /** Who the agent is and how it lives here. */
  system: string
  prompt: string
  model: string
  thinking: string | null
  /** The conversation to go on with, by the service's own name for it. */
  session: string | null
  /** How often the model may be called before the turn ends. */
  steps: number
  key: string | null
  signal: AbortSignal

  /** A provider must ask this before every single thing an agent does, and obey it. */
  check: (act: Act) => Verdict
  /** Asks the user. For a verdict of `ask`. */
  ask: (act: Act) => Promise<boolean>
  started: (act: Act) => void
  /** `ok` is false when it did not work, so nothing was changed. */
  done: (act: Act, ok: boolean) => void
}

export type Step =
  /** The conversation has a name now, so it can be continued later. */
  | { type: 'session'; id: string }
  | { type: 'text'; text: string }

/** A turn that failed for a reason the user can understand. The text is shown as it is. */
export class ProviderTrouble extends Error {
  constructor(readonly trouble: Trouble, text: string) { super(text) }
}

export interface ProviderState { ready: boolean; account: string; models: ModelChoice[] }

export interface AgentProvider {
  /** Saved with agents and settings, so it never changes. */
  readonly id: string
  readonly name: string
  /** How you are signed in and what there is to choose. Must not cost anything. */
  look(key: string | null): Promise<ProviderState>
  /** Runs one turn. Ends when the answer is complete, throws when it is not, and stops on `turn.signal`. */
  run(turn: Turn): AsyncIterable<Step>
  /** Whether a conversation can still be continued. */
  has(session: string, folder: string): Promise<boolean>
  forget(session: string, folder: string): Promise<void>
}
