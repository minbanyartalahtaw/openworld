import type { Choice, ModelChoice } from '../../../shared/agent-events'

export interface Offer {
  id: string
  providerID: string
  name: string
  family?: string
  status: string
  enabled: boolean
  capabilities: { tools: boolean; input: string[]; output: string[] }
  variants: { id: string }[]
  time: { released: number }
  cost: { input: number; output: number }[]
  limit: { context: number }
}

export const zen = 'opencode'
export const go = 'opencode-go'
export const idOf = ({ providerID, id }: Pick<Offer, 'providerID' | 'id'>): string => `${providerID}/${id}`

const levels: [string, string][] = [['none', 'Off'], ['minimal', 'Minimal'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['xhigh', 'Extra high'], ['max', 'Highest'], ['thinking', 'On']]
const thinking = ({ variants }: Offer): Choice[] => levels.filter(([id]) => variants.some((one) => one.id === id)).map(([id, name]) => ({ id, name }))

const isFree = ({ cost }: Offer): boolean => cost.every(({ input, output }) => input === 0 && output === 0)
const price = (usd: number): string => `$${Number(usd.toFixed(2))}`
const about = (offer: Offer): string => {
  const [cost] = offer.cost
  return offer.providerID === go ? 'In your OpenCode Go plan' : isFree(offer) || !cost ? 'Free' : `${price(cost.input)} in and ${price(cost.output)} out for a million tokens`
}

const recent = 180 * 24 * 60 * 60_000

export function choices(offers: Offer[], paid: boolean, plan: boolean, now = Date.now()): ModelChoice[] {
  const usable = offers.filter((one) => one.enabled && one.status === 'active' && one.capabilities.tools && one.capabilities.output.includes('text')
    && (one.providerID === zen ? paid || isFree(one) : one.providerID === go && paid && plan))
  const planned = new Set(usable.filter((one) => one.providerID === go).map(({ id }) => id))
  const kind = (one: Offer): string => `${one.providerID} ${one.family ?? one.id}`
  const newest = new Map<string, number>()
  for (const one of usable) newest.set(kind(one), Math.max(newest.get(kind(one)) ?? 0, one.time.released))
  return usable
    .filter((one) => one.providerID === go || !planned.has(one.id))
    .filter((one) => one.time.released === newest.get(kind(one)) || now - one.time.released < recent)
    .sort((a, b) => Number(b.providerID === go) - Number(a.providerID === go) || (paid ? 0 : Number(thinking(b).length > 0) - Number(thinking(a).length > 0)) || b.time.released - a.time.released)
    .map((one) => ({ id: idOf(one), name: one.name, about: about(one), thinking: thinking(one) }))
}
