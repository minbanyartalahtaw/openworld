import { expect, test } from 'vitest'
import { firstStyle, goodNames } from '../../shared/shop'
import { besideNames, limits } from '../../shared/town'
import { aChatId, agentChanges, agentIds, anAgentId, apiKey, changedChannel, mind, newAgent, newChannel, newMessage, oneGood, oneLink, settings, thread } from './checks'
import { newAgentId, newChannelId } from './ids'

const agent = { kind: 'logo', name: 'Ann', color: '#f0503f', beside: null, trait: 'Your agent', slot: 0, instructions: 'Help.', mind: { model: null, thinking: null }, terminal: { mode: 'off', see: [], steps: null }, browser: false }
const channel = { name: 'Team', about: '', color: '#f0503f', style: firstStyle, members: [], lead: null }

test('only ids made by the app are accepted', () => {
  for (let i = 0; i < 200; i++) expect(anAgentId(newAgentId())).toHaveLength(12)
  for (const id of ['', 'a_', '../../etc', 'a_k3f9x2m7q', 'a_k3f9x2m7qpp', 'a_K3F9X2M7QP', 'a_k3f9x2m7qp\n', 'a_../../../..', 7, null, ['a_k3f9x2m7qp']]) expect(() => anAgentId(id), String(id)).toThrow()
  expect(thread({ kind: 'channel', id: newChannelId() }).kind).toBe('channel')
  expect(() => thread({ kind: 'agent', id: newChannelId() })).toThrow()
})

test('a chat between two agents needs two real ids', () => {
  const [a, b, c] = [newAgentId(), newAgentId(), newAgentId()]
  expect(thread({ kind: 'pair', id: `${a}.${b}` })).toEqual(thread({ kind: 'pair', id: `${b}.${a}` }))
  for (const id of ['', '.', '..', '../..', 'a.b', a, `${a}.`, `${a}.${b}.${c}`, `${a}.${newChannelId()}`]) expect(() => thread({ kind: 'pair', id }), id).toThrow()
  for (const id of [a, newChannelId()]) expect(aChatId(id)).toBe(id)
  for (const id of ['', 'c-', '../../etc', `${a}.${b}`, 7, null]) expect(() => aChatId(id), String(id)).toThrow()
})

test('only pages on the internet are opened', () => {
  expect(oneLink({ url: 'https://example.com/a b?c=1' })).toEqual({ url: 'https://example.com/a%20b?c=1' })
  for (const url of ['', 'example.com', 'file:///etc/passwd', 'javascript:alert(1)', 'data:text/html,x', 'mailto:a@b.c', 'smb://host/x', 'https://bank.com@evil.example/', 'https://a:b@c.d/', `https://a.b/${'x'.repeat(2000)}`, '/bin/sh', 7, null, ['https://a.b']]) expect(() => oneLink({ url }), String(url).slice(0, 60)).toThrow()
})

test('names are trimmed, filled in, short and on one line', () => {
  expect(newAgent({ ...agent, name: '  Ann  ' }).name).toBe('Ann')
  for (const name of ['', '   ', 'x'.repeat(limits.name + 1), 'two\nlines', 5, undefined]) expect(() => newAgent({ ...agent, name })).toThrow('name')
})

test('instructions have a limit, and unknown fields are dropped', () => {
  expect(newAgent({ ...agent, instructions: 'x'.repeat(limits.instructions) }).instructions).toHaveLength(limits.instructions)
  expect(() => newAgent({ ...agent, instructions: 'x'.repeat(limits.instructions + 1) })).toThrow('instructions')
  expect(newAgent({ ...agent, id: 'mine', path: '/etc' })).toEqual(agent)
  expect(() => newAgent({ ...agent, kind: 'dragon' })).toThrow('kind')
  expect(() => newAgent({ ...agent, slot: limits.agents })).toThrow('slot')
})

test('the item beside a house is one of the known ones, or goes with the look', () => {
  for (const beside of [...besideNames, null]) expect(newAgent({ ...agent, beside }).beside).toBe(beside)
  expect(agentChanges({ beside: null })).toEqual({ beside: null })
  for (const beside of ['sword', '', 1, '../lamp']) expect(() => agentChanges({ beside }), String(beside)).toThrow('beside')
})

test('changes may leave fields out, but not carry wrong ones', () => {
  expect(agentChanges({ color: '#20b978' })).toEqual({ color: '#20b978' })
  expect(agentChanges({ slot: 4, id: 'x' })).toEqual({})
  expect(() => agentChanges({ color: 'red' })).toThrow('color')
  expect(() => agentChanges(null)).toThrow()
  expect(() => agentChanges({ tasks: [['Water', 'yes']] })).toThrow('tasks[0][1]')
})

test('settings, model names and keys are checked', () => {
  const good = { model: { provider: 'claude', id: 'sonnet' }, thinking: 'medium', atOnce: 3, budget: 2.5, opens: 'evening', text: 'large', picture: 'low', view: 'messages', list: 'icons', groups: [{ name: 'Work', chats: ['a_0123456789', 'c-0123'], shut: true }] }
  expect(settings(good)).toEqual(good)
  expect(settings({ ...good, budget: undefined }).budget).toBe(1)
  expect(settings({ ...good, shade: 'dark' })).toEqual(good)
  for (const opens of ['last', 'morning', 'afternoon', 'evening', 'midnight']) expect(settings({ ...good, opens }).opens).toBe(opens)
  expect(mind({ model: { provider: 'local', id: 'qwen3:30b@q4/x' }, thinking: null }).model?.id).toBe('qwen3:30b@q4/x')
  for (const bad of [{ atOnce: 0 }, { atOnce: 11 }, { atOnce: 2.5 }, { thinking: 'very hard' }, { opens: 'noon' }, { opens: null }, { text: 'huge' }, { text: 1.3 }, { text: 'toString' }, { picture: 'ultra' }, { picture: null }, { view: 'list' }, { view: null }, { list: 'tiny' }, { list: null }, { groups: null }, { groups: [{ name: '', chats: [], shut: false }] }, { groups: [{ name: 'Work', chats: ['../x'], shut: false }] }, { groups: [{ name: 'Work', chats: ['c-0123', 'c-0123'], shut: false }] }, { groups: [{ name: 'Work', chats: [] }] }, { model: { provider: '../x', id: 'a' } }, { model: { provider: 'claude', id: '--flag x' } }]) expect(() => settings({ ...good, ...bad }), JSON.stringify(bad)).toThrow()
  expect(apiKey('sk-ant-api03-abc_DEF')).toBe('sk-ant-api03-abc_DEF')
  for (const bad of ['', 'short', 'has a space in it', 'line\nbreak-line', 'x'.repeat(limits.key + 1)]) expect(() => apiKey(bad)).toThrow('API key')
})

test('channels need different members, and a lead who is one of them', () => {
  const [a, b] = [newAgentId(), newAgentId()]
  expect(newChannel({ ...channel, members: [a, b], lead: b }).lead).toBe(b)
  expect(() => newChannel({ ...channel, members: [a], lead: b })).toThrow('lead')
  expect(() => newChannel({ ...channel, members: [a, a] })).toThrow('repeats')
  expect(() => newChannel({ ...channel, members: Array.from({ length: limits.members + 1 }, newAgentId) })).toThrow('members')
  expect(() => changedChannel({ ...channel, id: 'c-../..' })).toThrow('id')
  expect(() => newChannel({ ...channel, style: 'castle' })).toThrow('style')
  expect(() => agentIds([a, a])).toThrow('repeats')
})

test('only things with a price can be bought', () => {
  expect(oneGood({ item: goodNames[0], price: 0 })).toEqual({ item: goodNames[0] })
  for (const bad of [{ item: 'banner' }, { item: 'castle' }, { item: null }, {}, null]) expect(() => oneGood(bad)).toThrow()
})

test('a message needs text or files, and files have limits', () => {
  const message = newMessage(anAgentId)
  const id = newAgentId()
  const view = new TextEncoder().encode('RIFF0000WEBP')
  const file = { name: 'a.png', bytes: new Uint8Array(3), view }
  expect(message({ id, text: ' ', files: [file] }).files).toEqual([file])
  expect(message({ id, text: 'Hi', files: [] }).text).toBe('Hi')
  const big = new Uint8Array(limits.file)
  const bad = [
    [], Array(limits.files + 1).fill(file), [{ ...file, name: ' ' }], [{ ...file, bytes: [1] }], [{ ...file, bytes: new Uint8Array(limits.file + 1) }],
    [{ ...file, view: new Uint8Array(20) }], Array(3).fill({ ...file, bytes: big })
  ]
  for (const files of bad) expect(() => message({ id, text: ' ', files })).toThrow()
})
