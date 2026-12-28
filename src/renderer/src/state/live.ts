import { type AgentEvent, type AgentStatus, type Live, follow } from '../../../shared/agent-events'
import { hearAnswer } from './chats'
import { api } from './store'

/** What agents are doing right now. Main keeps the same list; events keep the two the same. */
const lives = new Map<string, Live>()
export const liveOf = (id: string) => lives.get(id)
/** The words for it, the same in every view. */
export const statusWords: Record<AgentStatus, string> = {
  idle: 'Resting', queued: 'Waiting', thinking: 'Working', tool: 'Working', needs_user: 'Needs you', error: 'Could not answer', done: 'Resting'
}
export const statusOf = (id: string) => statusWords[lives.get(id)?.status ?? 'idle']
export const isBusy = (id: string) => ['queued', 'thinking', 'tool', 'needs_user'].includes(lives.get(id)?.status ?? '')

/** Listens to the agents from now on. `hear` is called after every change; without an event it is the state at the start. */
export const startLive = async (hear: (id: string, event?: AgentEvent) => void) => {
  api().on('agent:event', ({ id, event }) => {
    const live = follow(lives.get(id), event)
    if (live) lives.set(id, live)
    else lives.delete(id)
    if (event.type === 'message_done') hearAnswer(id, event.message)
    hear(id, event)
  })
  const now = await api().chat.live()
  // Main answers and tells in order, so events after this answer are also newer than it.
  lives.clear()
  for (const [id, live] of now) {
    lives.set(id, live)
    hear(id)
  }
}
