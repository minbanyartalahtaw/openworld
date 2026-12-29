import { mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { gistOf, limits } from '../../shared/town'
import { dropFiles, keepFiles, safeName } from './attachments'

let root: string
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'openworld-attach-')) })
afterEach(() => rmSync(root, { recursive: true }))
const file = (name: string) => ({ name, bytes: new Uint8Array([1]), view: null })

test('names of attached files cannot lead anywhere else', () => {
  expect(safeName('Photo 2026.png')).toBe('Photo 2026.png')
  expect(safeName('../../etc/passwd')).not.toMatch(/[/]|^[.]/)
  expect(safeName('a\\b:c?.txt')).toBe('a-b-c-.txt')
  expect(safeName('con.txt')).toBe('file-con.txt')
  for (const name of ['..', '.', ' ', '\n']) expect(safeName(name)).toBe('file')
  expect([...safeName(`${'x'.repeat(500)}.pdf`)]).toHaveLength(limits.fileName)
  expect(safeName('fox\u202egnp.exe')).toBe('foxgnp.exe')
})

test('files never replace each other, and can be dropped again', () => {
  const kept = keepFiles(root, [file('a.txt'), file('a.txt'), file('../a.txt')])
  expect(new Set(kept.map(({ path }) => path)).size).toBe(3)
  expect(readdirSync(root)).toEqual(['attachments'])
  dropFiles(root, kept)
  expect(readdirSync(join(root, 'attachments'))).toEqual([])
})

test('a link in place of the folder is refused', () => {
  const [home, other] = [join(root, 'home'), join(root, 'other')]
  mkdirSync(home)
  mkdirSync(other)
  symlinkSync(other, join(home, 'attachments'))
  expect(() => keepFiles(home, [file('a.txt')])).toThrow()
  expect(readdirSync(other)).toEqual([])
})

test('a message without text is named after its files', () => {
  const one = (name: string, picture: boolean) => ({ id: 1, name, path: name, size: 1, picture })
  expect(gistOf({ text: 'Hi', files: [one('a.png', true)] })).toBe('Hi')
  expect(gistOf({ text: '', files: [one('a.png', true)] })).toBe('Photo')
  expect(gistOf({ text: '', files: [one('a.png', true), one('b.png', true)] })).toBe('2 photos')
  expect(gistOf({ text: '', files: [one('a.txt', false)] })).toBe('a.txt')
  expect(gistOf({ text: '', files: [one('a.txt', false), one('b.png', true)] })).toBe('2 files')
})
