import fs from 'node:fs'
import { mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { type Store, openStore } from './index'
import { mostPerPlace } from './library'

let root: string
let store: Store
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'openworld-library-'))
  store = openStore(root)
})
afterEach(() => {
  store.close()
  rmSync(root, { recursive: true })
  vi.restoreAllMocks()
})
const agent = (name: string) => store.agents.create({ kind: 'logo', name, color: '#f0503f', trait: '', slot: store.agents.list().length, instructions: 'Help.', mind: { model: null, thinking: null } }).id
const put = (place: string, path: string, text = 'x') => writeFileSync(join(place === 'shared' ? store.shared : store.agents.workspace(place), path), text)
const paths = () => store.library.list().map((f) => f.path).sort()
const byPath = (path: string) => store.library.list().find((f) => f.path === path)!

test('files show with their maker, and only safe kinds open', () => {
  const ann = agent('Ann')
  for (const name of ['plan.txt', 'prices.csv', 'rose.PNG', 'page.html', 'run.sh', 'pic.svg', 'game.desktop']) put(ann, name)
  put('shared', 'both.md')
  const folder = store.agents.workspace(ann)
  store.works.keep(ann, folder, 'plan.txt')
  store.works.keep('shared', store.shared, 'both.md', ann)
  store.library.start()
  expect(byPath('plan.txt')).toMatchObject({ place: ann, by: ann, kind: 'text', opens: true, size: 1, folder: '' })
  expect(byPath('both.md')).toMatchObject({ place: 'shared', by: ann })
  expect(byPath('prices.csv')).toMatchObject({ kind: 'table', by: null })
  expect(byPath('rose.PNG').kind).toBe('picture')
  for (const name of ['page.html', 'run.sh', 'pic.svg', 'game.desktop']) {
    expect(byPath(name)).toMatchObject({ kind: 'other', opens: false })
    expect(() => store.library.file(byPath(name).id, true), name).toThrow('not opened')
    expect(store.library.file(byPath(name).id)).toBe(join(folder, name))
  }
})

test('hidden files and links stay out, and a file that became a link is not opened', () => {
  const ann = agent('Ann')
  const folder = store.agents.workspace(ann)
  mkdirSync(join(folder, '.git'))
  put(ann, '.git/config')
  put(ann, '.secret')
  put(ann, 'good.txt')
  symlinkSync('/etc/passwd', join(folder, 'link.txt'))
  store.library.start()
  expect(paths()).toEqual(['good.txt'])
  const { id } = byPath('good.txt')
  rmSync(join(folder, 'good.txt'))
  symlinkSync('/etc/passwd', join(folder, 'good.txt'))
  expect(() => store.library.file(id)).toThrow('No such file')
  expect(() => store.library.read(id)).toThrow('No such file')
  expect(() => store.library.file(999)).toThrow('No such file')
})

test('changes are noticed on their own, in new folders too', async () => {
  const ann = agent('Ann')
  store.library.start()
  store.library.onChange = vi.fn()
  put(ann, 'one.txt')
  // Longer than usual, for a computer that has no watcher left.
  await vi.waitFor(() => expect(store.library.onChange).toHaveBeenCalled(), 6000)
  expect(paths()).toEqual(['one.txt'])
  const bo = agent('Bo')
  mkdirSync(join(store.agents.workspace(bo), 'deep'))
  await new Promise((resolve) => setTimeout(resolve, 100))
  put(bo, 'deep/two.txt')
  put('shared', 'three.txt')
  await vi.waitFor(() => expect(paths()).toEqual(['deep/two.txt', 'one.txt', 'three.txt']), 3000)
  rmSync(join(store.agents.workspace(ann), 'one.txt'))
  await vi.waitFor(() => expect(paths()).toEqual(['deep/two.txt', 'three.txt']), 3000)
}, 15_000)

test('a folder is only a label, and survives a change of the file and a restart', () => {
  const ann = agent('Ann')
  put(ann, 'plan.txt')
  const id = store.library.find(ann, 'plan.txt')!
  store.library.setFolder(id, 'Garden')
  put(ann, 'plan.txt', 'longer now')
  store.close()
  store = openStore(root)
  store.library.start()
  expect(byPath('plan.txt')).toMatchObject({ id, folder: 'Garden', size: 10 })
  expect(store.library.find(ann, 'nothing.txt')).toBeUndefined()
})

test('files of a deleted agent leave the Library, and come back with Undo as they were', () => {
  const ann = agent('Ann')
  put(ann, 'plan.txt')
  store.library.start()
  store.library.setFolder(byPath('plan.txt').id, 'Garden')
  const { id } = byPath('plan.txt')
  store.deleteAgents([ann])
  expect(paths()).toEqual([])
  expect(() => store.library.file(id)).toThrow('No such file')
  store.restoreAgents([{ id: ann, slot: 0 }])
  expect(byPath('plan.txt')).toMatchObject({ id, folder: 'Garden' })
})

test('the beginning of a text can be read, and nothing else', () => {
  const ann = agent('Ann')
  put(ann, 'long.txt', 'က'.repeat(50_000))
  put(ann, 'short.csv', 'a,b')
  put(ann, 'pic.png')
  store.library.start()
  const long = store.library.read(byPath('long.txt').id)!
  expect(long.cut).toBe(true)
  expect(long.text).toBe('က'.repeat(33_333))
  expect(store.library.read(byPath('short.csv').id)).toEqual({ text: 'a,b', cut: false })
  expect(store.library.read(byPath('pic.png').id)).toBeNull()
})

test('one folder with very many files cannot fill the Library', () => {
  const ann = agent('Ann')
  for (let i = 0; i < mostPerPlace + 5; i++) put(ann, `${i}.txt`, '')
  store.library.start()
  expect(paths()).toHaveLength(mostPerPlace)
  renameSync(store.agents.workspace(ann), join(root, 'away'))
  store.library.scan(ann)
  expect(paths()).toEqual([])
})

test('without room for another watcher it looks by itself every few seconds', () => {
  const real = fs.watch
  fs.watch = (() => { throw Object.assign(new Error('too many open files'), { code: 'EMFILE' }) })
  syncBuiltinESMExports()
  vi.useFakeTimers()
  const said = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    const ann = agent('Ann')
    store.library.onChange = vi.fn()
    store.library.start()
    vi.advanceTimersByTime(5000)
    expect(store.library.onChange).not.toHaveBeenCalled()
    put(ann, 'one.txt')
    vi.advanceTimersByTime(5000)
    expect(store.library.onChange).toHaveBeenCalledTimes(1)
    expect(said).toHaveBeenCalledTimes(1)
  } finally {
    vi.useRealTimers()
    fs.watch = real
    syncBuiltinESMExports()
  }
})
