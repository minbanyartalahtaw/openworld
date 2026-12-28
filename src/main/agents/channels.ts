import type { Channel, Message } from '../../shared/town'
import type { Store } from '../store'
import { type Room, talk } from './prompt'

/** How many of the newest messages always stay as they are, and how many make a new summary worth it. */
export const newest = 20
export const pileUp = 40

/** Who answers when you write in a channel: only its lead. The first member, when nobody was chosen. */
export const leadOf = ({ lead, members }: Channel): string | null => (lead && members.includes(lead) ? lead : members[0] ?? null)

/** What an agent may know about a channel: who is there, a summary, and the newest messages after it. Never all of it. */
export function room(store: Store, id: string, agent: string, leave: number[] = []): Room {
  const channel = store.channels.show(id)
  const lead = leadOf(channel)
  const summary = store.records.summary(id)
  const people = store.agents.people()
  const messages = store.messagesSince({ kind: 'channel', id }, summary?.upTo ?? 0, pileUp + newest)
    .filter((m: Message) => m.who !== 'note' && !leave.includes(m.id))
  return {
    name: channel.name, about: channel.about, leads: lead === agent,
    lead: people.find((one) => one.id === lead)?.name ?? '',
    members: people.filter((one) => channel.members.includes(one.id) && one.id !== agent),
    // The summary is made a little later than the 40th message, so both ends are cut: by number and by size.
    summary: summary?.text ?? '', talk: talk(summary ? messages : messages.slice(-pileUp), (who) => store.agents.nameOf(who) ?? 'an agent')
  }
}
