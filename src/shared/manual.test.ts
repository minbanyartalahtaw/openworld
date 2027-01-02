import { expect, test } from 'vitest'
import { findChapters, manual } from './manual'

const first = (asked: string) => findChapters(asked)[0]?.id

test('every chapter has its own name and something to read', () => {
  for (const key of ['id', 'title'] as const) expect(new Set(manual.map((one) => one[key].toLowerCase())).size).toBe(manual.length)
  for (const { title, about, text } of manual) {
    expect(title.length).toBeLessThan(30)
    expect(about).toMatch(/\.$/)
    expect(text.length).toBeGreaterThan(200)
    expect(text).not.toMatch(/undefined|NaN|\[object/)
  }
})

test('a question finds the right chapter', () => {
  expect(first('library')).toBe('library')
  expect(first('What is the Library in this app?')).toBe('library')
  expect(first('how do I get more burn')).toBe('shop')
  expect(first('Shop and Burn')).toBe('shop')
  expect(first('connect claude')).toBe('ai')
  expect(first('skill')).toBe('skills')
  expect(first('memory')).toBeDefined()
  expect(first('make a channel')).toBe('channels')
  expect(first('make a group')).toBe('channels')
  expect(first('sign in to a website')).toBe('browser')
  expect(first('write a program or website')).toBe('coding')
  expect(first('coding')).toBe('coding')
  expect(first('what does a group remember')).toBe('group-memory')
  expect(first('agents ask each other')).toBe('teamwork')
  expect(first('move a house')).toBeDefined()
  expect(findChapters('zebra')).toEqual([])
  expect(findChapters('  ?')).toEqual([])
})
