import { expect, test } from 'vitest'
import { isTalkKey } from './speech'

const pressed = { key: 'd', code: 'KeyD', ctrlKey: true, altKey: false, shiftKey: false, metaKey: false }

test.each([
  ['Ctrl + D', {}, true],
  ['with Caps Lock', { key: 'D' }, true],
  ['the D of another keyboard layout', { code: 'KeyH' }, true],
  ['a keyboard without Latin letters', { key: 'ိ' }, true],
  ['another letter in the place of D', { key: 'e' }, false],
  ['only D', { ctrlKey: false }, false],
  ['AltGr', { altKey: true }, false],
  ['Shift too', { shiftKey: true }, false]
])('%s', (_, change, is) => expect(isTalkKey({ ...pressed, ...change })).toBe(is))
