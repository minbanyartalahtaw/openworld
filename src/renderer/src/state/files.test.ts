import { expect, test, vi } from 'vitest'
import type { OpenWorldApi } from '../../../shared/ipc'
import type { LibraryFile } from '../../../shared/town'
import { type Sift, cells, files, folders, makerOf, readFiles, setFolder, sifted, sizeOf } from './files'
import { budgetLine } from './shelf'

const file = (id: number, path: string, more: Partial<LibraryFile> = {}): LibraryFile =>
  ({ id, place: 'a_1', path, by: 'a_1', kind: 'text', opens: true, size: 10, at: 0, folder: '', ...more })
const all: Sift = { word: '', kind: '', who: '', folder: '' }
const found = (change: Partial<Sift>) => sifted({ ...all, ...change }).map((f) => f.id)

test('files are found by word, kind, maker and folder', async () => {
  const label = vi.fn(() => Promise.resolve())
  vi.stubGlobal('window', { openworld: { library: {
    list: () => Promise.resolve([file(1, 'deep/Soup.md', { folder: 'Recipes' }), file(2, 'plan.csv', { place: 'shared', kind: 'table' }), file(3, 'mine.txt', { place: 'shared', by: null }), file(4, 'rose.png', { place: 'a_2', by: 'a_2', kind: 'picture' })]),
    setFolder: label
  } } satisfies { library: Partial<OpenWorldApi['library']> } })
  await readFiles()
  expect(found({})).toEqual([1, 2, 3, 4])
  expect(found({ word: ' soup ' })).toEqual([1])
  expect(found({ word: 'recip' })).toEqual([1])
  expect(found({ kind: 'table' })).toEqual([2])
  // What an agent put into the shared folder is still its work.
  expect(found({ who: 'a_1' })).toEqual([1, 2])
  expect(found({ who: 'shared' })).toEqual([2, 3])
  expect(makerOf(files()[2])).toBe('you')
  await setFolder(4, 'Garden')
  expect(label).toHaveBeenCalledWith({ id: 4, folder: 'Garden' })
  expect(folders()).toEqual(['Garden', 'Recipes'])
  expect(found({ folder: 'Garden' })).toEqual([4])
})

test('a line of a table is cut at commas, but not inside quotes', () => {
  expect(cells('a,"b, c",,"say ""hi"""')).toEqual(['a', 'b, c', '', 'say "hi"'])
  expect(cells('a,b\tc', true)).toEqual(['a,b', 'c'])
})

test('sizes are short and count bytes, not letters', () => {
  expect([sizeOf(file(1, 'x', { size: 900 })), sizeOf(file(1, 'x', { size: 2048 })), sizeOf(file(1, 'x', { size: 3 * 1024 * 1024 }))]).toEqual(['900 bytes', '2 KB', '3.0 MB'])
  const memory = (text: string, essential = true) => ({ id: 'm', text, essential })
  expect(budgetLine([])).toBe('0 of 4 KB')
  expect(budgetLine([memory('x')])).toBe('0.1 of 4 KB')
  // Each of these letters takes three bytes.
  expect(budgetLine([memory('မ'.repeat(700)), memory('y'.repeat(2000), false)])).toBe('2.1 of 4 KB')
})
