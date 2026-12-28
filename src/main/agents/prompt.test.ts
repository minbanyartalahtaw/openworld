import { expect, test } from 'vitest'
import type { Message } from '../../shared/town'
import { goOnPrompt, systemPrompt, turnPrompt } from './prompt'

const says = (id: number, who: string, text: string): Message => ({ id, who, name: who, text, at: 0, stopped: false })
const chat = [says(1, 'player', 'Hello'), says(2, 'a', 'Hi there'), says(3, 'player', 'Plant roses'), says(4, 'player', 'Red ones')]

test('the system prompt has the name, the place, the day and the instructions', () => {
  const text = systemPrompt({ name: 'Ann', instructions: 'Always answer in rhymes.', app: 'Open World', today: 'Monday' })
  for (const part of ['You are Ann', 'Open World', 'Today is Monday', 'Always answer in rhymes.']) expect(text).toContain(part)
  expect(text.endsWith('Always answer in rhymes.')).toBe(true)
})

test('a running conversation only gets what is new', () => {
  expect(turnPrompt(chat, 2, false)).toEqual({ text: 'Plant roses\n\nRed ones', last: 4 })
  expect(turnPrompt(chat, 3, false)).toEqual({ text: 'Red ones', last: 4 })
  expect(turnPrompt(chat, 4, false)).toBeNull()
})

test('a new conversation also gets what was said before', () => {
  const asked = turnPrompt(chat, 2, true)
  expect(asked?.text).toContain('User: Hello\n\nYou: Hi there')
  expect(asked?.text.endsWith('Plant roses\n\nRed ones')).toBe(true)
  expect(turnPrompt([says(1, 'player', 'Hello')], 0, true)).toEqual({ text: 'Hello', last: 1 })
})

test('a long history is cut from the oldest side', () => {
  const long = Array.from({ length: 50 }, (_, i) => says(i + 1, i % 2 ? 'a' : 'player', `${i + 1} ${'x'.repeat(500)}`))
  const asked = turnPrompt([...long, says(51, 'player', 'Now?')], 50, true)!
  expect(asked.text.length).toBeLessThan(13_000)
  expect(asked.text).toContain('You: 50 x')
  expect(asked.text).not.toContain('User: 1 x')
})

test('after Stop the agent hears how far its answer got, once', () => {
  const cut = [says(1, 'player', 'A story'), { ...says(2, 'a', 'Once a fox'), stopped: true }, says(3, 'player', 'Who was it about?')]
  const asked = turnPrompt(cut, 1, false)!
  expect(asked.text).toContain('<answer>\nOnce a fox\n</answer>')
  expect(asked.text.endsWith('Now the user writes:\n\nWho was it about?')).toBe(true)
  expect(turnPrompt([...cut, says(4, 'a', 'A fox'), says(5, 'player', 'Thanks')], 3, false)?.text).toBe('Thanks')
  expect(goOnPrompt(cut.slice(0, 2), 1)).toMatch(/Once a fox[^]*Please go on\.$/)
  expect(goOnPrompt([], 1)).toBe('Your last answer broke off. Please go on.')
})
