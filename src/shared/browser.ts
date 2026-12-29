/** The browser of an agent, as the page of the app shows it. */
export interface Tab { id: number; title: string; url: string; loading: boolean; safe: boolean; trouble: string }
/** A file a site wants to give. It waits until the user says yes. */
export interface Offer { id: number; name: string; size: number; site: string }

export interface Browsing {
  agent: string
  tabs: Tab[]
  at: number | null
  back: boolean
  forward: boolean
  /** Who uses it now. While the user does, the agent can neither look nor press anything. */
  hand: 'agent' | 'user'
  offers: Offer[]
}

export interface Place { agent: string; x: number; y: number; width: number; height: number }

export type Move = 'back' | 'forward' | 'reload' | 'stop'

export const siteOf = (url: string): string => {
  try {
    return new URL(url).host.replace(/^www\./, '')
  } catch {
    return ''
  }
}
