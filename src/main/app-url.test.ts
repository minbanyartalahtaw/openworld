import { expect, test } from 'vitest'
import { isSamePage } from './app-url'

const file = 'file:///opt/app/out/renderer/index.html'

test('accepts only the app page itself', () => {
  expect(isSamePage(file, file)).toBe(true)
  expect(isSamePage(`${file}#room`, file)).toBe(true)
  expect(isSamePage('http://localhost:5173/', 'http://localhost:5173')).toBe(true)
})

test('rejects every other page', () => {
  expect(isSamePage('file:///etc/passwd', file)).toBe(false)
  expect(isSamePage('https://example.com/opt/app/out/renderer/index.html', file)).toBe(false)
  expect(isSamePage('http://localhost:5174/', 'http://localhost:5173')).toBe(false)
  expect(isSamePage('about:blank', file)).toBe(false)
  expect(isSamePage('', file)).toBe(false)
})
