import { type AgentEvent, type AgentStatus, type ChainView, type Fill, type Live, type Walk, follow } from '../../../shared/agent-events'
import type { Browsing } from '../../../shared/browser'
import type { Message, Thread } from '../../../shared/town'
import { hearMessage } from './chats'
import { hearPurse } from './purse'
import { hearMemories } from './shelf'
import { api } from './store'
import { hearInstructions } from './town'

/** What agents are doing right now. Main keeps the same lists; events keep the two the same. */
const lives = new Map<string, Live>()
const chains = new Map<string, ChainView>()
const fills = new Map<string, Fill | null>()
export const liveOf = (id: string) => lives.get(id)
/** The words for it, the same in every view. */
export const statusWords: Record<AgentStatus, string> = {
  idle: 'Resting', queued: 'Waiting', thinking: 'Working', tool: 'Working', needs_user: 'Needs you', error: 'Could not answer', done: 'Resting'
}
const working = (live: Live | undefined) => Boolean(live && ['queued', 'thinking', 'tool', 'needs_user'].includes(live.status))
export const anyWorking = () => [...lives.values()].some(working)

/** The agents somebody asked and waits for, in all chains or in those that started in one chat. */
export const waitsFor = (who: string, root?: string) =>
  [...new Set([...chains.values()].filter((c) => !root || c.root.id === root).flatMap((c) => c.waiting.filter((w) => w.who === who).flatMap((w) => w.on)))]

/** Everything that goes on in one chat, or started there. `key` is the id of an agent, a channel or a pair. */
export const nowIn = (key: string) => {
  const all = [...lives]
  return {
    /** Agents that write in this chat. */
    here: all.filter(([id, { task }]) => (task ? task.where.id : id) === key),
    /** Agents that do a part of it somewhere else, and what this chat's own agent does for others. */
    away: all.filter(([id, { task }]) => task && task.where.id !== key && (task.root.id === key || id === key)),
    waiting: [...chains.values()].filter((c) => c.root.id === key).flatMap((c) => c.waiting)
  }
}
/** Whether there is something to stop in a chat. */
export const isBusy = (key: string) => {
  const { here, away, waiting } = nowIn(key)
  return waiting.length > 0 || [...here, ...away].some(([, live]) => working(live))
}

/** How full a conversation is, in percent. At 100 its older part is summed up. */
export const usedOf = (id: string) => {
  const fill = fills.get(id)
  return fill ? Math.min(100, Math.max(0, Math.round((fill.used / fill.size) * 100))) : null
}
export const readFill = async (id: string) => { if (!fills.has(id)) fills.set(id, await api().chat.fill({ id })) }
/** The agent forgot its conversation. */
export const emptied = (id: string) => fills.set(id, null)

/** What a view does when something happened. The lists here are up to date by then. */
export interface Ears {
  /** Without an event it is the state at the start. */
  agent: (id: string, event?: AgentEvent) => void
  message: (thread: Thread, message: Message) => void
  chain: (chain: ChainView) => void
  fill: (id: string) => void
  walk: (walk: Walk) => void
  /** An agent added a rule to its own instructions. */
  rule: (id: string, before: string, now: string) => void
  /** An agent changed something on its bookshelf, or wrote a skill. */
  shelf: (id: string) => void
  files: () => void
  burn: () => void
  pages: (now: Browsing) => void
}

/** Listens to the agents from now on. */
export const startLive = async (ears: Ears) => {
  const take = (chain: ChainView) => {
    if (chain.over) chains.delete(chain.id)
    else chains.set(chain.id, chain)
    ears.chain(chain)
  }
  api().on('agent:event', ({ id, event }) => {
    const live = follow(lives.get(id), event)
    if (live) lives.set(id, live)
    else lives.delete(id)
    ears.agent(id, event)
  })
  api().on('message:added', ({ thread, message }) => {
    hearMessage(thread, message)
    ears.message(thread, message)
  })
  api().on('chain:event', take)
  api().on('chat:filled', ({ id, fill }) => {
    fills.set(id, fill)
    ears.fill(id)
  })
  api().on('agent:walk', ears.walk)
  api().on('agent:instructions', ({ id, instructions }) => ears.rule(id, hearInstructions(id, instructions), instructions))
  api().on('memory:changed', ({ agent }) => {
    hearMemories(agent).then(() => ears.shelf(agent)).catch((error: unknown) => console.error('No memories', error))
  })
  api().on('skills:changed', ({ owner }) => ears.shelf(owner))
  api().on('library:changed', ears.files)
  api().on('burn:changed', (wallet) => {
    hearPurse(wallet)
    ears.burn()
  })
  api().on('browser:changed', ears.pages)
  const now = await api().chat.live()
  // Main answers and tells in order, so events after this answer are also newer than it.
  lives.clear()
  chains.clear()
  for (const [id, live] of now.agents) {
    lives.set(id, live)
    ears.agent(id)
  }
  now.chains.forEach(take)
}
