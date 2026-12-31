import { expect, test } from 'vitest'

const pages = import.meta.glob<string>(['./*.ts', '!./*.test.ts'], { query: '?raw', import: 'default', eager: true })
const shared = ['pin', 'end', 'ask', 'wrong']
const namesIn = (text: string) => [...text.matchAll(/class="([^"]*)"/g)].flatMap(([, names]) => names.split(/[^\w-]+/)).filter(Boolean)

test('the look of the speech window does not reach another page', () => {
  const own = namesIn(pages['./voice.ts']).filter((name) => !shared.includes(name))
  expect(own).toContain('engine')
  const others = new Set(Object.entries(pages).filter(([file]) => file !== './voice.ts').flatMap(([, text]) => namesIn(text)))
  expect(own.filter((name) => others.has(name))).toEqual([])
})
