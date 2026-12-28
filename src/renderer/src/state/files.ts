export const kinds = { text: { one: 'Document', many: 'Documents', icon: 'page', tone: '#2f9df4' }, picture: { one: 'Picture', many: 'Pictures', icon: 'picture', tone: '#ff7fb6' }, table: { one: 'Table', many: 'Tables', icon: 'table', tone: '#20b978' } }
export type Kind = keyof typeof kinds
export interface File { id: string; name: string; kind: Kind; who: string; maker: string; when: number; body: string }

/** The files agents made. The Library reads the real ones from Phase 6 on; until then it is empty. */
export const files = (): File[] => []

export const dayOf = (when: number) => {
  const start = (t: number) => new Date(t).setHours(0, 0, 0, 0)
  const days = Math.round((start(Date.now()) - start(when)) / 86400000)
  return days < 1 ? 'Today' : days === 1 ? 'Yesterday' : new Date(when).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
}
