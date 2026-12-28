import { type Group, groupLimits } from '../../../shared/agent-events'
import type { Chat } from './inbox'
import { brains } from './mind'

/** The groups of the chat list, in their order. A chat is in one group, or in none. */
export const groups = () => brains.settings.groups
export const roomForGroup = () => groups().length < groupLimits.groups
export const groupOf = (id: string) => groups().find((group) => group.chats.includes(id))
export const groupTaken = (name: string, self: Group | null) => groups().some((group) => group !== self && group.name.toLowerCase() === name.trim().toLowerCase())

/** Puts a chat in a group, or in none. */
export const moveChat = (id: string, to: Group | null) => {
  for (const group of groups()) group.chats = group.chats.filter((one) => one !== id)
  to?.chats.push(id)
}
/** Changes a group, or makes a new one. Chats that were in other groups leave those. */
export const saveGroup = (old: Group | null, name: string, chats: string[]) => {
  const group = old ?? { name, chats: [], shut: false }
  if (!old) groups().push(group)
  group.name = name
  group.chats = []
  for (const id of chats) moveChat(id, group)
}
/** Removes a group, not its chats. Answers how to take that back. */
export const dropGroup = (group: Group) => {
  const at = groups().indexOf(group)
  groups().splice(at, 1)
  return () => {
    group.chats = group.chats.filter((id) => !groupOf(id))
    groups().splice(at, 0, group)
  }
}
/** Gives a group the place of another one. */
export const moveGroup = (group: Group, to: Group) => {
  const at = groups().indexOf(to)
  groups().splice(groups().indexOf(group), 1)
  groups().splice(at, 0, group)
}
/** Forgets chats that are gone. */
export const tidyGroups = (known: string[]) => { for (const group of groups()) group.chats = group.chats.filter((id) => known.includes(id)) }
export const inGroup = (chats: Chat[], group: Group | null) => chats.filter(({ id }) => (group ? group.chats.includes(id) : !groupOf(id)))
