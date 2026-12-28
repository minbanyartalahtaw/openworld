import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { inside, judge } from './permissions'

let base: string
let root: string
beforeEach(() => {
  base = realpathSync(mkdtempSync(join(tmpdir(), 'openworld-guard-')))
  root = join(base, 'workspace')
  mkdirSync(join(root, 'plans'), { recursive: true })
  mkdirSync(join(base, 'workspace-other'))
  writeFileSync(join(root, 'notes.txt'), 'mine')
  writeFileSync(join(base, 'secret.txt'), 'not yours')
})
afterEach(() => rmSync(base, { recursive: true }))
const mine = () => false

test('paths inside the folder are fine, also when they do not exist yet', () => {
  expect(inside(root, 'notes.txt')).toBe(join(root, 'notes.txt'))
  expect(inside(root, '.')).toBe(root)
  expect(inside(root, join(root, 'new', 'deep', 'file.md'))).toBe(join(root, 'new', 'deep', 'file.md'))
  expect(inside(root, 'plans/../notes.txt')).toBe(join(root, 'notes.txt'))
  expect(inside(root, '..notes')).toBe(join(root, '..notes'))
})

test('paths outside the folder are refused', () => {
  for (const path of ['..', '../', '../secret.txt', '/etc/passwd', '/', 'plans/../../secret.txt', join(base, 'workspace-other'), join(base, 'workspace-other', 'x'), '~/.ssh/id_rsa', '~', 'notes.txt\0.png']) {
    expect(inside(root, path), path).toBeNull()
  }
})

test('links that lead outside are refused, also for new files behind them', () => {
  symlinkSync(join(base, 'secret.txt'), join(root, 'file-link'))
  symlinkSync(base, join(root, 'folder-link'))
  symlinkSync(join(base, 'not-there'), join(root, 'dangling'))
  symlinkSync(join(root, 'notes.txt'), join(root, 'good-link'))
  for (const path of ['file-link', 'folder-link', 'folder-link/secret.txt', 'folder-link/new.txt', 'dangling']) expect(inside(root, path), path).toBeNull()
  expect(inside(root, 'good-link')).toBe(join(root, 'notes.txt'))
})

test('a folder that is itself behind a link still works', () => {
  symlinkSync(root, join(base, 'shortcut'))
  expect(inside(join(base, 'shortcut'), 'notes.txt')).toBe(join(root, 'notes.txt'))
  expect(inside(join(base, 'shortcut'), '../secret.txt')).toBeNull()
})

test('search patterns cannot climb out', () => {
  const look = (pattern: string) => judge(root, { kind: 'list', path: '.', pattern }, mine).go
  for (const good of ['**/*.txt', '*.{ts,js}', 'plans/**', '.hidden/*']) expect(look(good), good).toBe('yes')
  for (const bad of ['../*', '/etc/*', '**/../../*', '{..,plans}/*', '{.,a}{.,b}/*', '~/*', 'C:\\Users\\*', '\\\\server\\*']) expect(look(bad), bad).toBe('no')
})

test('only changes to files that are yours need a question', () => {
  const yours = (path: string) => path === 'notes.txt'
  expect(judge(root, { kind: 'read', path: 'notes.txt' }, yours).go).toBe('yes')
  expect(judge(root, { kind: 'write', path: 'notes.txt' }, yours).go).toBe('ask')
  expect(judge(root, { kind: 'edit', path: './plans/../notes.txt' }, yours).go).toBe('ask')
  expect(judge(root, { kind: 'write', path: 'plans/new.txt' }, yours).go).toBe('yes')
  expect(judge(root, { kind: 'write', path: '../secret.txt' }, () => true).go).toBe('no')
})
