import type { Activity, Sum, UsageReport } from '../../../shared/agent-events'
import type { Use } from '../../../shared/town'
import { brains } from './mind'
import { api } from './store'

/** What agents did together, and what their answers used, in words that fit every view. */

export const readActivity = (id: string): Promise<Activity[]> => api().activity.list({ id })
export const readUsage = (): Promise<UsageReport> => api().usage.load()

const stops: Record<string, (who: string) => string> = {
  hops: () => 'Stopped: too many hand-offs', pair: (who) => `Stopped: went back and forth with ${who} too often`,
  back: (who) => `Did not hand the work back to ${who}`, time: () => 'Stopped waiting: the time was over', cost: () => 'Stopped: the money limit was reached'
}
export const activityLine = ({ kind, other, channel, why }: Activity) => {
  const who = other?.name ?? 'another agent'
  const what = {
    asked: `Asked ${who}`, was_asked: `Got a question from ${who}`, answered: `Answered ${who}`, got_reply: `Got a reply from ${who}`, stopped: (stops[why] ?? (() => 'Stopped'))(who)
  }[kind]
  return channel ? `${what} in ${channel}` : what
}
export const clockOf = (at: number) => {
  const date = new Date(at)
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return date.toDateString() === new Date().toDateString() ? time : `${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${time}`
}

const number = (n: number) => n.toLocaleString('en-US')
/** Money is always an estimate. */
export const money = (usd: number) => (usd > 0 && usd < 0.01 ? 'less than $0.01' : `about $${usd.toFixed(2)}`)
const modelName = (id: string) => brains.providers.flatMap((p) => p.models).find((m) => m.id === id)?.name ?? id
/** What one answer used, for the small line below it. */
export const useLine = ({ model, tokens, usd, ms }: Use) => `${modelName(model)}. ${number(tokens)} tokens, ${money(usd)}, ${ms < 1000 ? 'less than 1 second' : `${Math.round(ms / 1000)} s`}`
export const sumLine = ({ answers, tokens, usd }: Sum) => (answers ? `${number(answers)} ${answers === 1 ? 'answer' : 'answers'}, ${number(tokens)} tokens, ${money(usd)}` : 'Nothing yet')
