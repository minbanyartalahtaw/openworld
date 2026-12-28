import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { metaPolicy } from './csp'

test('index.html carries the same policy as the response header', () => {
  const html = readFileSync(new URL('../renderer/index.html', import.meta.url), 'utf8')
  expect(html).toContain(`content="${metaPolicy}"`)
})
