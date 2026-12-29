import { type Message, type Sending, type Thread, gistOf } from '../../../shared/town'
import { hearInbox } from './inbox'
import { api } from './store'
import { channels } from './town'

/** A chat's key is the id of its agent, channel or pair, which are never the same. */

/** The part of a chat that was read so far, oldest first, and whether there is more before it. */
export interface Chat { lines: Message[]; more: boolean }
const chats = new Map<string, Chat>()

const threadOf = (id: string): Thread => ({ kind: id.includes('.') ? 'pair' : channels.some((c) => c.id === id) ? 'channel' : 'agent', id })
export const chatOf = (id: string) => chats.get(id)

/** Reads the newest page of a chat, unless it was read before. */
export const readChat = async (id: string) => {
  if (chats.has(id)) return
  const { messages, more } = await api().messages.list({ thread: threadOf(id), before: null })
  // Something may have been said while the page was on its way.
  const newer = (chats.get(id)?.lines ?? []).filter((line) => !messages.some((m) => m.id === line.id))
  chats.set(id, { lines: [...messages, ...newer], more })
}

/** Reads one page further back. */
export const readOlder = async (id: string) => {
  const chat = chats.get(id)
  if (!chat?.more) return
  const first = chat.lines[0].id
  const { messages, more } = await api().messages.list({ thread: threadOf(id), before: first })
  if (chat.lines[0].id !== first) return
  chat.lines.unshift(...messages)
  chat.more = more
}

/** Adds a new line to a chat that was read before. The others get it when they are read. */
const put = (id: string, line: Message) => {
  const lines = chats.get(id)?.lines
  if (!lines || lines.some((m) => m.id === line.id)) return
  lines.push(line)
  lines.sort((a, b) => a.id - b.id)
}
/** Main added a message to a chat. */
export const hearMessage = ({ kind, id }: Thread, message: Message) => {
  put(id, message)
  const channel = kind === 'channel' && message.who !== 'note' && channels.find((c) => c.id === id)
  if (channel) Object.assign(channel, { count: channel.count + 1, last: { who: message.who, name: message.name, text: gistOf(message) } })
}

/** Saves what you wrote and adds it to the chat. An agent then starts to answer. */
export const say = async (id: string, text: string, files: Sending[] = []) => {
  await readChat(id)
  const thread = threadOf(id)
  const message = await (thread.kind === 'channel' ? api().channels.send({ id, text, files }) : api().chat.send({ id, text, files }))
  hearMessage(thread, message)
  hearInbox(thread, message, true)
}
