import { beforeEach, expect, test } from 'vitest'
import { newSettings } from '../../../shared/agent-events'
import { dropGroup, groupOf, groupTaken, groups, moveChat, moveGroup, saveGroup, tidyGroups } from './groups'
import { brains } from './mind'

const all = () => groups().map(({ name, chats }) => [name, ...chats].join(' '))

beforeEach(() => {
  brains.settings = newSettings()
  saveGroup(null, 'Home', ['ann', 'bob'])
  saveGroup(null, 'Work', ['cleo'])
})

test('a chat is never in two groups', () => {
  moveChat('ann', groups()[1])
  expect(all()).toEqual(['Home bob', 'Work cleo ann'])
  saveGroup(groups()[0], 'House', ['cleo', 'bob'])
  expect(all()).toEqual(['House cleo bob', 'Work ann'])
  moveChat('ann', null)
  expect(groupOf('ann')).toBeUndefined()
})

test('a deleted group comes back in its place, without chats that moved on', () => {
  const undo = dropGroup(groups()[0])
  expect(all()).toEqual(['Work cleo'])
  moveChat('ann', groups()[0])
  undo()
  expect(all()).toEqual(['Home bob', 'Work cleo ann'])
})

test('groups change places, and need different names', () => {
  saveGroup(null, 'Fun', [])
  moveGroup(groups()[0], groups()[2])
  expect(all()).toEqual(['Work cleo', 'Fun', 'Home ann bob'])
  moveGroup(groups()[2], groups()[0])
  expect(all()).toEqual(['Home ann bob', 'Work cleo', 'Fun'])
  expect(groupTaken(' work ', groups()[0])).toBe(true)
  expect(groupTaken('WORK', groups()[1])).toBe(false)
})

test('chats that are gone are forgotten', () => {
  tidyGroups(['bob', 'cleo'])
  expect(all()).toEqual(['Home bob', 'Work cleo'])
})
