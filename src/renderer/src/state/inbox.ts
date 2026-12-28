import type { Message, Thread } from '../../../shared/town'
import { api } from './store'
import { type Resident, channels, residents } from './town'

/** The last thing said in each chat, and how many answers you have not seen yet. */
const lasts = new Map<string, Message>()
const news = new Map<string, number>()

/** One line of the chat list. */
export interface Chat { id: string; name: string; color: string; agent: Resident | null; last: Message | undefined; news: number }

const take = (id: string, message: Message) => { if ((lasts.get(id)?.id ?? 0) < message.id) lasts.set(id, message) }
export const loadInbox = async () => { for (const { id, message } of await api().messages.latest()) take(id, message) }

/** Something was said. `seen` is whether you are looking at that chat right now. */
export const hearInbox = ({ kind, id }: Thread, message: Message, seen: boolean) => {
  if (kind === 'pair' || message.who === 'note') return
  take(id, message)
  if (!seen && message.who !== 'player') news.set(id, (news.get(id) ?? 0) + 1)
}
export const markSeen = (id: string) => { news.delete(id) }

/** Agents and channels in one list: the newest chat first, and then those nobody wrote in yet. */
export const inbox = (word = ''): Chat[] => {
  const line = (one: { id: string; name: string; color: string }, agent: Resident | null): Chat =>
    ({ id: one.id, name: one.name, color: one.color, agent, last: lasts.get(one.id), news: news.get(one.id) ?? 0 })
  return [...residents.map((r) => line(r, r)), ...channels.map((c) => line(c, null))]
    .filter(({ name }) => name.toLowerCase().includes(word.trim().toLowerCase()))
    .sort((a, b) => (b.last?.id ?? 0) - (a.last?.id ?? 0))
}
