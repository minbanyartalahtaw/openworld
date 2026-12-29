import { afterEach, expect, test } from 'vitest'
import { follow } from '../../../shared/agent-events'
import { type Terminal, limits } from '../../../shared/town'
import { folderName, newTerminal, stepChoices, terminals, usesTerminal, withFolder, withWriting, withoutFolder } from './terminal'

afterEach(() => { terminals.ready = { own: true, full: true, why: '' } })
const own: Terminal = { mode: 'own', see: [], steps: null }

test('a new agent gets the whole computer, or no terminal where none works', () => {
  expect(newTerminal().mode).toBe('full')
  terminals.ready = { own: false, full: false, why: 'No Git.' }
  expect(newTerminal().mode).toBe('off')
})

test('folders are added once, only to look at, and up to the limit', () => {
  const one = withFolder(own, '/a')
  expect(one.see).toEqual([{ path: '/a', write: false }])
  expect(withFolder(one, '/a')).toBe(one)
  expect(withWriting(one, 0).see).toEqual([{ path: '/a', write: true }])
  expect(withoutFolder(withFolder(one, '/b'), 0).see).toEqual([{ path: '/b', write: false }])
  const full = Array.from({ length: limits.seen }, (_, i) => `/${i}`).reduce(withFolder, own)
  expect(withFolder(full, '/more')).toBe(full)
  expect(own.see).toEqual([])
})

test('a folder is called by its last part', () => {
  expect(['/home/me/work', '/home/me/work/', 'C:\\Users\\me\\Work', '/'].map(folderName)).toEqual(['work', 'work', 'Work', '/'])
})

test('the list of steps always holds the chosen number', () => {
  expect(stepChoices(own)).toContain(100)
  expect(stepChoices({ ...own, steps: 77 })).toContain(77)
})

test('an agent is at the terminal while a command runs, also in the background', () => {
  const at = follow(follow(null, { type: 'command_started', id: 'c', command: 'ls' }), { type: 'status', status: 'tool' })!
  expect(usesTerminal(at)).toBe(true)
  const after = follow(follow(at, { type: 'command_done', id: 'c', code: 0 }), { type: 'status', status: 'thinking' })!
  expect(usesTerminal(after)).toBe(false)
  const server = follow(follow(after, { type: 'running', commands: [{ id: 'c', command: 'npm run dev' }] }), { type: 'status', status: 'done' })!
  expect([server.status, usesTerminal(server)]).toEqual(['idle', true])
  expect(follow(server, { type: 'running', commands: [] })).toBeNull()
  expect(usesTerminal(undefined)).toBe(false)
})
