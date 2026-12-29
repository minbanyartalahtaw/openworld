import type { Browsing } from '../../../shared/browser'

/** What the browser of every agent shows now. Main keeps the same; events keep the two the same. */
const seen = new Map<string, Browsing>()

export const browsingOf = (agent: string): Browsing => seen.get(agent) ?? { agent, tabs: [], at: null, back: false, forward: false, hand: 'agent', offers: [] }
export const hearBrowsing = (now: Browsing) => { seen.set(now.agent, now) }
export const tabOf = ({ tabs, at }: Browsing) => tabs.find(({ id }) => id === at)
export const isBlank = (url: string) => !url || url === 'about:blank'
export const sizeText = (bytes: number) => (bytes <= 0 ? '' : bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(1)} MB`)
