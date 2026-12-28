import { beforeEach, expect, test } from 'vitest'
import type { TownSnapshot } from '../../../shared/town'
import { now, pack, read, townPlan, unpack, write } from '../world/plan'
import { blankAgent, channels, dropAgents, freeSlot, limit, mine, nameTaken, residents, restore, saveAgent, saveChannel, snapshot } from './town'

const addAgent = (name: string) => {
  const agent = { ...blankAgent(freeSlot()), id: `a-${name}`, name, instructions: 'Help.' }
  expect(saveAgent(agent)).toBe(true)
  return agent
}
const copy = () => JSON.parse(JSON.stringify(snapshot())) as TownSnapshot

beforeEach(() => {
  residents.splice(0)
  channels.splice(0)
  now.plan = townPlan()
  Object.assign(mine, { notes: [], skills: [], tasks: [] })
  restore(null)
})

test('a new town has no agents and no channels', () => {
  expect(residents).toHaveLength(0)
  expect(channels).toHaveLength(0)
  expect(freeSlot()).toBe(0)
})

test('each agent gets the first free lot, and a freed lot is used again', () => {
  const [a, b, c] = ['Ann', 'Bo', 'Cy'].map(addAgent)
  expect([a, b, c].map((r) => r.slot)).toEqual([0, 1, 2])
  dropAgents([b.id])
  expect(freeSlot()).toBe(1)
})

test('the town holds 100 agents and no more', () => {
  for (let i = 0; i < limit; i++) addAgent(`Agent ${i}`)
  expect(freeSlot()).toBeUndefined()
  expect(saveAgent({ ...blankAgent(5), id: 'a-extra', name: 'Extra' })).toBe(false)
})

test('names are unique whatever their case, but an agent may keep its own', () => {
  const { id } = addAgent('Garden Helper')
  expect(nameTaken('garden helper')).toBe(true)
  expect(nameTaken(' Garden Helper ')).toBe(true)
  expect(nameTaken('Garden Helper', id)).toBe(false)
  expect(nameTaken('Garden')).toBe(false)
})

test('undoing a delete brings back the agent, its lot and its channel seat', () => {
  const [a, b] = ['Ann', 'Bo'].map(addAgent)
  saveChannel({ id: 'c-1', name: 'Team', about: '', color: '#f0503f', members: [a.id, b.id], lead: a.id, talk: [] })
  const undo = dropAgents([a.id])
  expect(channels[0]).toMatchObject({ members: [b.id], lead: b.id })
  expect(undo()).toBe(1)
  expect(channels[0]).toMatchObject({ members: [a.id, b.id], lead: a.id })
  expect(residents.find((r) => r.id === a.id)?.slot).toBe(0)
})

test('a saved town comes back the same', () => {
  const a = addAgent('Ann')
  saveChannel({ id: 'c-1', name: 'Team', about: 'Plans', color: '#f0503f', members: [a.id], lead: a.id, talk: [{ who: 'player', name: 'You', text: 'Hi <b>' }] })
  mine.notes.push('Buy seeds')
  const saved = copy()
  dropAgents([a.id])
  mine.notes.splice(0)
  expect(restore(saved)).toBe(true)
  expect(copy()).toEqual(saved)
})

test('a damaged town is refused', () => {
  addAgent('Ann')
  const saved = copy()
  const bad = (change: object) => ({ ...saved, ...change }) as TownSnapshot
  expect(restore(bad({ version: 2 }))).toBe(false)
  expect(restore(bad({ residents: [{ ...saved.residents[0], kind: 'dragon' }] }))).toBe(false)
  expect(restore(bad({ residents: [saved.residents[0], saved.residents[0]] }))).toBe(false)
  expect(restore(bad({ channels: null }))).toBe(false)
  expect(restore({} as TownSnapshot)).toBe(false)
})

test('a map survives being written to a file and read back', () => {
  addAgent('Ann')
  const plan = read(write(now.plan))
  expect(plan).toEqual(now.plan)
  expect(read('not a map')).toBeNull()
  expect(unpack({ ...pack(now.plan), homes: [] })).toBeNull()
})
