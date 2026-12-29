import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { type Reach, inside, judge, spotOf } from './permissions'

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
/** An agent with its own folder, the shared one, and one skill. */
const reach = (): Reach => {
  for (const folder of ['shared', 'skill']) mkdirSync(join(base, folder), { recursive: true })
  writeFileSync(join(base, 'skill', 'more.md'), 'steps')
  return { own: root, shared: join(base, 'shared'), skills: [{ id: 'letters', folder: join(base, 'skill') }] }
}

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
  const look = (pattern: string) => judge(reach(), { kind: 'list', path: '.', pattern }, mine).go
  for (const good of ['**/*.txt', '*.{ts,js}', 'plans/**', '.hidden/*']) expect(look(good), good).toBe('yes')
  for (const bad of ['../*', '/etc/*', '**/../../*', '{..,plans}/*', '{.,a}{.,b}/*', '~/*', 'C:\\Users\\*', '\\\\server\\*']) expect(look(bad), bad).toBe('no')
})

test('only changes to files that are yours need a question', () => {
  const yours = ({ path }: { path: string }) => path === 'notes.txt'
  expect(judge(reach(), { kind: 'read', path: 'notes.txt' }, yours).go).toBe('yes')
  expect(judge(reach(), { kind: 'write', path: 'notes.txt' }, yours).go).toBe('ask')
  expect(judge(reach(), { kind: 'edit', path: './plans/../notes.txt' }, yours).go).toBe('ask')
  expect(judge(reach(), { kind: 'write', path: 'plans/new.txt' }, yours).go).toBe('yes')
  expect(judge(reach(), { kind: 'write', path: '../secret.txt' }, () => true).go).toBe('no')
})

test('the shared folder is open to everybody, and the folder of a skill only to read', () => {
  const all = reach()
  const [common, skill] = [join(base, 'shared', 'plan.txt'), join(base, 'skill', 'more.md')]
  expect(judge(all, { kind: 'write', path: common }, mine)).toEqual({ go: 'yes', file: common })
  expect(judge(all, { kind: 'edit', path: common }, () => true).go).toBe('ask')
  expect(judge(all, { kind: 'read', path: skill }, mine)).toEqual({ go: 'yes', file: skill })
  for (const kind of ['write', 'edit'] as const) expect(judge(all, { kind, path: skill }, mine).go).toBe('no')
  expect(spotOf(all, common)).toMatchObject({ place: 'shared', path: 'plan.txt', label: 'shared/plan.txt' })
  expect(spotOf(all, 'notes.txt')).toMatchObject({ place: 'own', path: 'notes.txt', label: 'notes.txt' })
  expect(spotOf(all, skill)?.label).toBe('skills/letters/more.md')
})

test('neither the shared folder nor a skill leads anywhere else', () => {
  const all = reach()
  symlinkSync(base, join(base, 'shared', 'out'))
  symlinkSync(join(base, 'secret.txt'), join(base, 'skill', 'out.txt'))
  mkdirSync(join(base, 'shared-not'))
  for (const path of [join(base, 'shared', '..', 'secret.txt'), join(base, 'shared', 'out', 'secret.txt'), join(base, 'skill', 'out.txt'), join(base, 'shared-not', 'x'), join(base, 'workspace-other', 'x'), '../shared-not/x']) {
    expect(judge(all, { kind: 'read', path }, mine).go, path).toBe('no')
  }
  // A skill that is off is not in reach.
  expect(judge({ ...all, skills: [] }, { kind: 'read', path: join(base, 'skill', 'more.md') }, mine).go).toBe('no')
})

const withTerminal = (mode: 'off' | 'own' | 'full', seen: { path: string; write: boolean }[] = [], why = ''): Reach => {
  const home = join(base, 'home')
  for (const folder of ['home/.ssh', 'home/Pictures', 'home/code', 'home/.config/Open World/agents/other', 'temp']) mkdirSync(join(base, folder), { recursive: true })
  const all = reach()
  return { ...all, terminal: { mode, why, seen, temp: join(base, 'temp'), guard: { home, app: join(home, '.config', 'Open World'), mine: [root, all.shared] } } }
}
const go = (at: Reach, command: string) => judge(at, { kind: 'run', id: 'c', command, cwd: root, background: false }, mine).go
const file = (at: Reach, kind: 'read' | 'write' | 'search', path: string) => judge(at, { kind, path }, mine).go

test('without a terminal every command is refused, and nothing farther away can be read', () => {
  for (const at of [reach(), withTerminal('off'), withTerminal('own', [], 'It does not work here.')]) expect(go(at, 'ls')).toBe('no')
  expect(judge(withTerminal('own', [], 'It does not work here.'), { kind: 'run', id: 'c', command: 'ls', cwd: root, background: false }, mine)).toEqual({ go: 'no', why: 'It does not work here.' })
  expect(file(withTerminal('off'), 'read', join(base, 'home/Pictures/a.png'))).toBe('no')
})

test('Own folders opens only the folders on the list', () => {
  const [pictures, code] = [join(base, 'home/Pictures'), join(base, 'home/code')]
  const at = withTerminal('own', [{ path: pictures, write: false }, { path: code, write: true }])
  expect([file(at, 'read', join(pictures, 'a.png')), file(at, 'write', join(pictures, 'a.png'))]).toEqual(['yes', 'no'])
  expect([file(at, 'read', join(code, 'a.ts')), file(at, 'write', join(code, 'a.ts'))]).toEqual(['yes', 'yes'])
  expect(file(at, 'read', '~/code/a.ts')).toBe('yes')
  for (const path of [join(base, 'home/x'), join(base, 'home/.ssh/id'), join(code, '../.ssh/id'), join(base, 'home/.config/Open World/agents/other/a')]) expect(file(at, 'read', path), path).toBe('no')
  expect([go(at, 'npm test'), go(at, 'cat ~/.ssh/id_rsa'), go(at, 'git push')]).toEqual(['yes', 'no', 'ask'])
  symlinkSync(join(base, 'home/.ssh'), join(code, 'link'))
  expect(file(at, 'read', join(code, 'link/id'))).toBe('no')
})

test('Full computer reads everywhere, and asks before it changes something or opens a private place', () => {
  const at = withTerminal('full')
  expect([file(at, 'read', join(base, 'home/Pictures/a.png')), file(at, 'write', join(base, 'home/Pictures/a.png')), file(at, 'write', 'mine.txt')]).toEqual(['yes', 'ask', 'yes'])
  for (const path of ['~/.ssh/id_rsa', join(base, 'home/.config/Open World/agents/other/a')]) expect(file(at, 'read', path), path).toBe('ask')
  expect([file(at, 'search', join(base, 'home/.ssh')), file(at, 'search', join(base, 'home'))]).toEqual(['ask', 'no'])
  expect([go(at, 'ls ~/Pictures'), go(at, 'rm -rf ~/Pictures'), go(at, 'sudo reboot'), go(at, 'cat ~/.ssh/id_rsa')]).toEqual(['yes', 'ask', 'ask', 'ask'])
})
