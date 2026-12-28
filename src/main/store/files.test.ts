import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { setAside, writeSafe } from './files'

let root: string
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'openworld-')) })
afterEach(() => rmSync(root, { recursive: true }))

test('a file is replaced whole, without leftovers', () => {
  const file = join(root, 'a.json')
  writeSafe(file, 'a much longer first version')
  writeSafe(file, 'short')
  expect(readFileSync(file, 'utf8')).toBe('short')
  expect(readdirSync(root)).toEqual(['a.json'])
})

test('a write that fails keeps the old version', () => {
  const file = join(root, 'a.json')
  mkdirSync(file) // A folder in the way makes the last step fail.
  expect(() => writeSafe(file, 'new')).toThrow()
  expect(readdirSync(root)).toEqual(['a.json'])
})

test('setting files aside never overwrites an earlier one', () => {
  const file = join(root, 'a.json')
  const kept = ['one', 'two', 'three'].map((text) => {
    writeSafe(file, text)
    return setAside(file)
  })
  expect(kept.map((path) => readFileSync(path, 'utf8'))).toEqual(['one', 'two', 'three'])
})
