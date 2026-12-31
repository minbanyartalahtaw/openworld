import type { Activity, Sum, UsageReport } from '../../../shared/agent-events'
import { api } from './store'

/** What agents did together, and what they used, in words that fit every view. */

export const readActivity = (id: string): Promise<Activity[]> => api().activity.list({ id })
export const readUsage = (): Promise<UsageReport> => api().usage.load()

const stops: Record<string, (who: string) => string> = {
  hops: () => 'Stopped: too many hand-offs', pair: (who) => `Stopped: went back and forth with ${who} too often`,
  back: (who) => `Did not hand the work back to ${who}`, time: () => 'Stopped waiting: the time was over', cost: () => 'Stopped: the money limit was reached'
}
export const activityLine = ({ kind, other, channel, why }: Activity) => {
  const who = other?.name ?? 'another agent'
  const what = {
    asked: `Asked ${who}`, was_asked: `Got a question from ${who}`, answered: `Answered ${who}`, got_reply: `Got a reply from ${who}`,
    remembered: 'Saved a memory', forgot: 'Forgot a memory', used_skill: 'Used a skill', saved_skill: 'Wrote a skill', removed_skill: 'Removed a skill', ran: 'Used the terminal', stopped: (stops[why] ?? (() => 'Stopped'))(who)
  }[kind]
  return channel ? `${what} in ${channel}` : what
}
export const clockOf = (at: number) => {
  const date = new Date(at)
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return date.toDateString() === new Date().toDateString() ? time : `${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${time}`
}

export const shortNumber = (n: number) => n.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 1 })
/** What many answers used, as numbers that are quick to read, such as “18.6K”, each with its name. The money is always an estimate. */
export const sumParts = ({ answers, tokens, usd }: Sum): [value: string, name: string][] => {
  return [[shortNumber(answers), answers === 1 ? 'answer' : 'answers'], [shortNumber(tokens), 'tokens'], [usd > 0 && usd < 0.01 ? '< $0.01' : `$${usd.toFixed(2)}`, 'estimated cost']]
}
