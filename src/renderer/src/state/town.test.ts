import { firstStyle } from '../../../shared/shop'
import { beforeEach, expect, test, vi } from 'vitest'
import type { OpenWorldApi } from '../../../shared/ipc'
import { type Agent, type Channel, type Town, limits, newProfile } from '../../../shared/town'
import '../world/homes'
import { now, pack, read, townPlan, unpack, write } from '../world/plan'
import { blankAgent, channels, dropAgents, dropChannel, dropNote, freeSlot, mine, nameTaken, profileOf, residents, restore, saveAgent, saveChannel, saveNote, saver } from './town'

/** Stands in for main. The real one has its own tests; this one only answers the way it does. */
const fakeMain = () => {
  const [agents, trash] = [new Map<string, Agent>(), new Map<string, Agent>()]
  const groups = new Map<string, Channel>()
  let n = 0
  const list = (): Channel[] => [...groups.values()].map((c) => {
    const members = c.members.filter((m) => agents.has(m))
    return { ...c, members, lead: c.lead && members.includes(c.lead) ? c.lead : (members[0] ?? null) }
  })
  const update = vi.fn<(change: { id: string; changes: object }) => Promise<void>>().mockResolvedValue()
  const saveTown = vi.fn<(town: Town) => Promise<void>>().mockResolvedValue()
  const create = vi.fn((draft: Omit<Agent, 'id' | 'profile'>) => {
    const agent = { ...draft, id: `a_${String(n++).padStart(10, '0')}`, profile: newProfile() }
    agents.set(agent.id, agent)
    return Promise.resolve(agent)
  })
  const api = {
    town: { save: saveTown },
    me: { save: () => Promise.resolve() },
    notes: {
      add: ({ text }) => Promise.resolve({ id: `n${n++}`, text }),
      remove: () => Promise.resolve(),
      restore: ({ id }) => Promise.resolve({ id, text: 'back' })
    },
    agents: {
      create, update,
      delete: ({ ids }) => {
        for (const id of ids) {
          trash.set(id, agents.get(id)!)
          agents.delete(id)
        }
        return Promise.resolve(list())
      },
      restore: ({ agents: wanted }) => {
        const back = wanted.map(({ id, slot }) => ({ ...trash.get(id)!, slot }))
        for (const agent of back) agents.set(agent.id, agent)
        return Promise.resolve({ agents: back, channels: list() })
      }
    },
    channels: {
      create: (draft) => {
        const channel = { ...draft, id: `c-000${n++}`, count: 0, last: null }
        groups.set(channel.id, channel)
        return Promise.resolve({ ...channel })
      },
      delete: () => Promise.resolve(),
      restore: ({ id }) => Promise.resolve(list().find((c) => c.id === id)!)
    }
  } as { [K in keyof OpenWorldApi]?: Partial<OpenWorldApi[K]> }
  vi.stubGlobal('window', { openworld: api })
  return { update, create, saveTown }
}

let main: ReturnType<typeof fakeMain>
const addAgent = async (name: string) => (await saveAgent({ ...blankAgent(freeSlot()!), name, instructions: 'Help.' }))!
const addAgents = async (...names: string[]) => {
  for (const name of names) await addAgent(name)
  return [...residents]
}
const empty = { town: null, me: { notes: [], tasks: [], hero: 'player' as const }, agents: [], channels: [] }
const team = (members: string[]): Channel => ({ id: '', name: 'Team', about: '', color: '#f0503f', style: firstStyle, members, lead: members[0], count: 0, last: null })

beforeEach(() => {
  main = fakeMain()
  restore(structuredClone(empty))
})

test('a new town has no agents and no channels', () => {
  expect(restore(structuredClone(empty))).toBe(false)
  expect(residents).toHaveLength(0)
  expect(channels).toHaveLength(0)
  expect(freeSlot()).toBe(0)
})

test('each agent gets the first free lot, and a freed lot is used again', async () => {
  const people = await addAgents('Ann', 'Bo', 'Cy')
  expect(people.map((r) => r.slot)).toEqual([0, 1, 2])
  await dropAgents([people[1].id])
  expect(freeSlot()).toBe(1)
})

test('the town holds 100 agents and no more', async () => {
  for (let i = 0; i < limits.agents; i++) await addAgent(`Agent ${i}`)
  expect(freeSlot()).toBeUndefined()
  expect(await saveAgent({ ...blankAgent(5), name: 'Extra' })).toBeNull()
})

test('names are unique whatever their case, but an agent may keep its own', async () => {
  const { id } = await addAgent('Garden Helper')
  expect(nameTaken('garden helper')).toBe(true)
  expect(nameTaken(' Garden Helper ')).toBe(true)
  expect(nameTaken('Garden Helper', id)).toBe(false)
  expect(nameTaken('Garden')).toBe(false)
})

test('undoing a delete brings back the agent, its lot and its channel seat', async () => {
  const [a, b] = await addAgents('Ann', 'Bo')
  const channel = await saveChannel(team([a.id, b.id]))
  const undo = await dropAgents([a.id])
  expect(channel).toMatchObject({ members: [b.id], lead: b.id })
  expect(await undo()).toBe(1)
  expect(channels[0]).toBe(channel)
  expect(channel).toMatchObject({ members: [a.id, b.id], lead: a.id })
  expect(residents.find((r) => r.id === a.id)?.slot).toBe(0)
})

test('undoing a deleted channel gives it the same place on the map', async () => {
  const { id } = await saveChannel(team([]))
  const spot = now.plan.spots.get(id)
  expect(spot).toBeDefined()
  const undo = await dropChannel(id)
  expect(now.plan.spots.has(id)).toBe(false)
  expect(await undo()).toBe(1)
  expect(now.plan.spots.get(id)).toEqual(spot)
})

test('an agent main refuses does not appear in town', async () => {
  main.create.mockRejectedValueOnce(new Error('disk full'))
  await expect(addAgent('Ann')).rejects.toThrow('disk full')
  expect(residents).toHaveLength(0)
})

test('a change to an agent sends only that change, and a deleted agent sends nothing', async () => {
  const [a, b] = await addAgents('Ann', 'Bo')
  saver.settle()
  a.color = '#20b978'
  profileOf(b).tasks.push(['Water', false])
  saver.save()
  await saver.flush()
  expect(main.update.mock.calls.map(([change]) => change)).toEqual([{ id: a.id, changes: { color: '#20b978' } }, { id: b.id, changes: { tasks: [['Water', false]] } }])
  await dropAgents([a.id])
  main.update.mockClear()
  saver.save()
  await saver.flush()
  expect(main.update).not.toHaveBeenCalled()
})

test('a removed note comes back in its old place', async () => {
  for (const text of ['One', 'back', 'Three']) await saveNote(null, text)
  const undo = await dropNote(mine.notes[1].id)
  expect(mine.notes.map((n) => n.text)).toEqual(['One', 'Three'])
  await undo()
  expect(mine.notes.map((n) => n.text)).toEqual(['One', 'back', 'Three'])
})

test('a saved town comes back, and a map that makes no sense is refused but keeps the rest', async () => {
  const [a] = await addAgents('Ann')
  const town: Town = { map: structuredClone(pack(now.plan)), time: 'evening', color: '#20b978' }
  const agent: Agent = { id: a.id, kind: 'logo', name: 'Ann', color: a.color, trait: a.trait, slot: 0, instructions: 'Help.', mind: { model: null, thinking: null }, terminal: { mode: 'off', see: [], steps: null }, browser: false, profile: newProfile() }
  expect(restore({ ...structuredClone(empty), town, agents: [agent] })).toBe(true)
  expect(pack(now.plan)).toEqual(town.map)
  expect(residents.map((r) => r.name)).toEqual(['Ann'])
  const bad: Town = { ...town, map: { ...town.map, homes: [] } }
  expect(restore({ ...structuredClone(empty), town: bad, agents: [agent] })).toBe(false)
  expect(residents.map((r) => r.name)).toEqual(['Ann'])
  expect(mine.color).toBe('#20b978')
  // The first save after that writes the whole town again.
  saver.save()
  await saver.flush()
  expect(main.saveTown).toHaveBeenCalledTimes(1)
})

test('a map survives being written to a file and read back', async () => {
  await addAgent('Ann')
  const plan = read(write(now.plan))
  expect(plan).toEqual(now.plan)
  expect(read('not a map')).toBeNull()
  expect(unpack({ ...pack(townPlan()), homes: [] })).toBeNull()
})
