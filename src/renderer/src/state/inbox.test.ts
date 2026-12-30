import { firstStyle } from '../../../shared/shop'
import { beforeEach, expect, test } from 'vitest'
import type { Message } from '../../../shared/town'
import { hearInbox, inbox, markSeen } from './inbox'
import { type Resident, channels, residents } from './town'

const said = (id: number, who: string): Message => ({ id, who, name: who, text: 'Hello', at: 0, stopped: false, to: null, use: null, ran: null })
const names = (word?: string) => inbox(word).map((chat) => chat.name)
const newsOf = (id: string) => inbox().find((chat) => chat.id === id)!.news

beforeEach(() => {
  residents.splice(0, residents.length, ...['Ann', 'Bob', 'Cleo'].map((name, slot) => ({ id: name, name, slot, color: '#f0503f' }) as Resident))
  channels.splice(0, channels.length, { id: 'team', name: 'Team', about: '', color: '#f0503f', style: firstStyle, members: [], lead: null, count: 0, last: null })
})

test('the newest chat comes first, and unused ones keep their order', () => {
  expect(names()).toEqual(['Ann', 'Bob', 'Cleo', 'Team'])
  hearInbox({ kind: 'channel', id: 'team' }, said(1, 'player'), true)
  hearInbox({ kind: 'agent', id: 'Bob' }, said(2, 'Bob'), true)
  expect(names()).toEqual(['Bob', 'Team', 'Ann', 'Cleo'])
  expect(names(' BO ')).toEqual(['Bob'])
})

test('only answers you did not see are counted', () => {
  const ann = { kind: 'agent', id: 'Ann' } as const
  hearInbox(ann, said(3, 'player'), false)
  hearInbox(ann, said(4, 'note'), false)
  hearInbox({ kind: 'pair', id: 'Ann.Bob' }, said(5, 'Bob'), false)
  expect(newsOf('Ann')).toBe(0)
  hearInbox(ann, said(6, 'Ann'), false)
  hearInbox(ann, said(7, 'Ann'), false)
  expect(newsOf('Ann')).toBe(2)
  markSeen('Ann')
  hearInbox(ann, said(8, 'Ann'), true)
  expect(newsOf('Ann')).toBe(0)
})
