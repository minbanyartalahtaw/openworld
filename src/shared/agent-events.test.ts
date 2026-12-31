import { expect, test } from 'vitest'
import { type AgentEvent, type Live, follow } from './agent-events'

const after = (...events: AgentEvent[]) => events.reduce<Live | null>(follow, null)
const uses = (label: string): AgentEvent => ({ type: 'tool_use', name: 'read', label })
const thinks: AgentEvent = { type: 'status', status: 'thinking' }

test('an agent shows the last three things it did, and what it does now', () => {
  const live = after(uses('a'), thinks, uses('b'), uses('c'), thinks, uses('d'), uses('d'), { type: 'status', status: 'tool' }, uses('e'))
  expect(live?.deeds.map(({ label }) => label)).toEqual(['b', 'c', 'd'])
  expect(live?.tool?.label).toBe('e')
})

test('a finished command is a message of its own, so the list starts again', () => {
  const running = after(uses('a'), thinks, { type: 'command_started', id: '1', command: 'ls' })
  expect(running).toMatchObject({ tool: { name: 'run', label: 'ls' }, deeds: [{ label: 'a' }] })
  expect(follow(running, { type: 'command_done', id: '1', code: 0 })).toMatchObject({ tool: null, deeds: [] })
  expect(after(uses('a'), thinks, { type: 'message_done' })?.deeds).toEqual([])
})
