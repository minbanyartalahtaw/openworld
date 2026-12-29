import type { Box } from './terminal'
import type { FileDoing, Fill, ModelChoice, PlanLimit, Trouble, WayInfo } from '../../shared/agent-events'

/**
 * The line between the town and the AI services. Claude, Codex, Hermes, Pi or a local model each get
 * one `AgentProvider`; the rest of the app only knows what is in this file.
 */

/** Something an agent wants to do with a file or folder. */
export interface FileAct { kind: FileDoing; path: string; pattern?: string }
export interface RunAct { kind: 'run'; id: string; command: string; cwd: string; background: boolean }
export type Act = FileAct | RunAct
export interface Output { text: string; code: number | null; background: string | null }
export interface Background { id: string; command: string; stop: () => Promise<void> }

/** The answer to an `Act`. `file` is the real, checked path: a provider must use it instead of what the model wrote. */
export type Verdict = { go: 'yes' | 'ask'; file: string; why?: string } | { go: 'no'; why: string }

/**
 * Something the app itself lets agents do. A provider only passes it on in its own form, and gives the
 * agent the text that comes back. Every field is a text.
 */
export interface Tool {
  name: string
  about: string
  fields: Record<string, string>
  call: (input: Record<string, unknown>) => Promise<{ ok: boolean; text: string }>
}

/** One answer to one or more messages. */
export interface Picture { path: string; data: Uint8Array }

export interface Turn {
  /** The folder the agent works in. Paths without a beginning start here. */
  folder: string
  /** Who the agent is and how it lives here. */
  system: string
  prompt: string
  pictures?: Picture[]
  model: string
  thinking: string | null
  /** The conversation to go on with, by the service's own name for it. */
  session: string | null
  /** Whether the service keeps this turn, so a later one can go on with it. */
  keep: boolean
  /** What the service counted for `session` until now, in dollars. */
  spent: number
  /** Whether the agent may use files, as far as `check` allows. */
  files: boolean
  tools: Tool[]
  /** The most this turn may cost, in dollars, as far as the service can tell. */
  budget: number
  /** How often the model may be called before the turn ends. */
  steps: number
  key: string | null
  signal: AbortSignal
  terminal?: Box | null
  fork?: boolean
  background?: (running: Background[]) => void

  /** A provider must ask this before every single thing an agent does, and obey it. */
  check: (act: Act) => Verdict
  /** Asks the user. For a verdict of `ask`. */
  ask: (act: Act) => Promise<boolean>
  started: (act: Act) => void
  /** `ok` is false when it did not work, so nothing was changed. */
  done: (act: Act, ok: boolean, output?: Output) => void
}

export type Step =
  /** The conversation has a name now, so it can be continued later. */
  | { type: 'session'; id: string }
  | { type: 'text'; text: string }
  /** What the turn used. `usd` is an estimate for this turn, `total` is for the whole conversation. */
  | { type: 'cost'; usd: number; total: number; read: number; cached: number; written: number }
  /** How full the conversation is. */
  | { type: 'fill'; fill: Fill }
  /** The service summed up the older part of the conversation to make room. */
  | { type: 'compacted' }

/** A turn that failed for a reason the user can understand. The text is shown as it is. */
export class ProviderTrouble extends Error {
  constructor(readonly trouble: Trouble, text: string) { super(text) }
}

export interface ProviderState { ready: boolean; account: string; models: ModelChoice[] }

export interface AgentProvider {
  /** Saved with agents and settings, so it never changes. */
  readonly id: string
  readonly name: string
  /** Its cheapest model, for small jobs such as summing up a channel. */
  readonly small: string
  /** The ways the user can connect it. */
  readonly ways: readonly WayInfo[]
  /** Asks the service about a key, for free. Null when it could not be asked. */
  accepts(key: string): Promise<boolean | null>
  /** How you are signed in and what there is to choose. Must not cost anything. */
  look(key: string | null): Promise<ProviderState>
  /** What is left of the plan you are signed in with. Must not cost anything. */
  left?(): Promise<PlanLimit[]>
  /** Runs one turn. Ends when the answer is complete, throws when it is not, and stops on `turn.signal`. */
  run(turn: Turn): AsyncIterable<Step>
  /** Whether a conversation can still be continued. */
  has(session: string, folder: string): Promise<boolean>
  forget(session: string, folder: string): Promise<void>
}
