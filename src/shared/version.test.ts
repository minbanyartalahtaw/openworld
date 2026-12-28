import { expect, test } from 'vitest'
import { formatAppLine } from './version'

test('formats the app line shown in the HUD', () => {
  const line = formatAppLine({
    name: 'Open World', version: '0.1.0', platform: 'linux', electron: '45.0.0', chrome: '1', dataRoot: '/data'
  })
  expect(line).toBe('Open World 0.1.0 · Electron 45.0.0 · linux')
})
