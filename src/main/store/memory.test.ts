import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { limits } from '../../shared/town'
import { MemoryShelf } from './memory'

let folder: string
let shelf: MemoryShelf
const open = () => new MemoryShelf(folder, () => {})
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'openworld-memory-'))
  shelf = open()
})
afterEach(() => rmSync(folder, { recursive: true }))
const texts = (list: { text: string }[]) => list.map((one) => one.text)

test('a memory is a file with a header, and files without one are searchable', () => {
  const { id } = shelf.add('Likes short answers', true)
  expect(readFileSync(join(folder, `${id}.md`), 'utf8')).toBe('---\ninclusion: essential\n---\nLikes short answers\n')
  writeFileSync(join(folder, 'old.md'), 'Has a cat\n')
  writeFileSync(join(folder, 'hand.md'), '---\r\ntitle: x\r\ninclusion:   essential\r\n---\r\nIs from Yangon\r\n')
  writeFileSync(join(folder, 'line.md'), '---\nJust a line above\n')
  expect(open().list().map(({ text, essential }) => [text, essential])).toEqual([['Likes short answers', true], ['Is from Yangon', true], ['---\nJust a line above', false], ['Has a cat', false]])
})

test('essential memories have a fixed budget in bytes, and the next one becomes searchable', () => {
  expect(shelf.add('a'.repeat(2000), true).essential).toBe(true)
  expect(shelf.add('b'.repeat(2000), true).essential).toBe(true)
  const over = shelf.add('c'.repeat(100), true)
  expect(over.essential).toBe(false)
  expect(shelf.essential()).toHaveLength(2)
  expect(shelf.add('d'.repeat(96), true).essential).toBe(true)
  // One that grows out of the budget, and one that gets room again.
  const [first] = shelf.list()
  expect(shelf.update(first.id, 'a'.repeat(2001), true).essential).toBe(false)
  expect(shelf.update(over.id, over.text, true).essential).toBe(true)
  // Burmese letters take three bytes each.
  expect(open().add('က'.repeat(700), true).essential).toBe(false)
})

test('a file edited by hand cannot break the budget', () => {
  writeFileSync(join(folder, 'a.md'), `---\ninclusion: essential\n---\n${'x'.repeat(limits.essential)}\n`)
  writeFileSync(join(folder, 'b.md'), '---\ninclusion: essential\n---\nOne more\n')
  expect(open().essential().map((one) => one.id)).toEqual(['a'])
})

test('there is a limit, and changing a memory never adds one', () => {
  for (let i = 0; i < limits.memories; i++) shelf.add(`Fact ${i}`, false)
  expect(shelf.full).toBe(true)
  expect(() => shelf.add('One more', false)).toThrow('full')
  shelf.update(shelf.list()[3].id, 'Fact 3 and 4', false)
  expect(shelf.list()).toHaveLength(limits.memories)
  expect(texts(open().list())).toContain('Fact 3 and 4')
})

test('a search finds words anywhere, the most first, then the newest', () => {
  for (const text of ['Garden: roses at the fence', 'Likes red roses', 'Garden: tulips', 'သူက မြန်မာ စကားပြောတယ်']) shelf.add(text, false)
  expect(texts(shelf.search('Which ROSES are in the garden?'))).toEqual(['Garden: roses at the fence', 'Garden: tulips', 'Likes red roses'])
  expect(texts(shelf.search('မြန်မာ'))).toEqual(['သူက မြန်မာ စကားပြောတယ်'])
  expect(shelf.search('trains')).toEqual([])
  expect(shelf.search('')).toEqual([])
  for (let i = 0; i < 15; i++) shelf.add(`${'Tree '.repeat(100)}${i}`, false)
  const many = shelf.search('tree')
  expect(many).toHaveLength(10)
  expect(many[0].text.length).toBeLessThan(310)
})

test('a forgotten memory waits in a hidden folder, comes back with Undo, and is gone after a while', () => {
  const { id } = shelf.add('Likes tea', true)
  shelf.forget(id)
  expect(shelf.list()).toEqual([])
  expect(open().list()).toEqual([])
  expect(readdirSync(join(folder, '.forgotten'))).toHaveLength(1)
  expect(shelf.restore(id)).toEqual({ id, text: 'Likes tea', essential: true })
  expect(readdirSync(join(folder, '.forgotten'))).toEqual([])
  shelf.forget(id)
  shelf.sweep(Date.now())
  expect(readdirSync(join(folder, '.forgotten'))).toHaveLength(1)
  shelf.sweep(Date.now() + 2 * 24 * 60 * 60 * 1000)
  expect(readdirSync(join(folder, '.forgotten'))).toEqual([])
  expect(() => shelf.forget('../../agent')).toThrow('No such note')
})
