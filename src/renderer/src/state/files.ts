import { library, residents } from './town'

export const kinds = { text: { one: 'Document', many: 'Documents', icon: 'page', tone: '#2f9df4' }, picture: { one: 'Picture', many: 'Pictures', icon: 'picture', tone: '#ff7fb6' }, table: { one: 'Table', many: 'Tables', icon: 'table', tone: '#20b978' } }
export type Kind = keyof typeof kinds
export interface File { id: string; name: string; kind: Kind; who: string; maker: string; when: number; body: string; sample: boolean }

const scene = (sky: string, inner: string) => `<svg viewBox="0 0 320 180" role="img" aria-label="Sample picture"><rect width="320" height="180" fill="${sky}"/>${inner}</svg>`
const cottage = (x: number, y: number, roof: string) => `<g transform="translate(${x} ${y})" stroke="#3a2114" stroke-width="4" stroke-linejoin="round"><path d="M-30 0v-36h60v36z" fill="#fff3d9"/><path d="M-42-34 0-70 42-34z" fill="${roof}"/><path d="M-9 0v-20a9 9 0 0 1 18 0V0z" fill="#8a4c26"/></g>`

const samples: [string, Kind, number, string][] = [
  ['Weekly plan', 'text', 1, 'Monday: choose the colors for the new page.\nTuesday: draw two ideas and compare them.\nWednesday: test on a small screen.\nThursday: fix what the test found.\nFriday: show the result and plan next week.'],
  ['Logo idea', 'picture', 5, scene('#ffe08a', '<g stroke="#3a2114" stroke-width="6" stroke-linejoin="round"><circle cx="160" cy="90" r="62" fill="#2f9df4"/><path d="m160 48 13 27 30 4-22 21 6 30-27-15-27 15 6-30-22-21 30-4z" fill="#ffd45c"/></g>')],
  ['Test results', 'table', 9, 'Check|Result|Note\nPage opens|Passed|Fast\nButtons work|Passed|All six\nSmall window|Failed|Text is cut off'],
  ['Reading list', 'text', 26, 'Three things to read before we start:\n\n1. How people pick colors for a game.\n2. What makes a button easy to press.\n3. Short notes from the last meeting.'],
  ['Town sketch', 'picture', 30, scene('#a8e0ff', `<path d="M0 118q80-34 160-8t160-6v76H0z" fill="#8fd63f"/><path d="M134 180q20-44 14-66h22q4 26 34 66z" fill="#f3d59b"/>${cottage(76, 130, '#f0503f')}${cottage(236, 132, '#9b5cf0')}`)],
  ['Shopping list', 'table', 52, 'Thing|How many\nPaint pots|4\nBrushes|6\nPaper rolls|2'],
  ['Meeting notes', 'text', 75, 'We agreed on the round logo.\nThe small window needs more work.\nNext meeting is on Friday.']
]

export const files = (): File[] => {
  if (!library.samples) return []
  const makers = residents.length ? residents.map(({ id, name }) => ({ id, name })) : ['Sample writer', 'Sample artist', 'Sample checker'].map((name) => ({ id: name, name }))
  return samples.map(([name, kind, hours, body], i) => {
    const { id, name: maker } = makers[i % makers.length]
    return { id: `s${i}`, name, kind, who: id, maker, when: Date.now() - hours * 3600000, body, sample: true }
  })
}

export const dayOf = (when: number) => {
  const start = (t: number) => new Date(t).setHours(0, 0, 0, 0)
  const days = Math.round((start(Date.now()) - start(when)) / 86400000)
  return days < 1 ? 'Today' : days === 1 ? 'Yesterday' : new Date(when).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
}
