export type SpeechStep = 'none' | 'loading' | 'ready'

export interface SpeechPack {
  step: SpeechStep
  part: number
  problem: string
}

export interface Heard {
  fixed: string
  loose: string
}

export type Opened = 'ready' | 'missing' | 'blocked'

export const noSpeech: SpeechPack = { step: 'none', part: 0, problem: '' }
export const soundRate = 16_000
export const mostSound = soundRate * 10
export const longestTalk = 5 * 60_000
export const packSize = '33 MB'
export const talkKeys = 'Ctrl + D'

interface Pressed { key: string; code: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }
/** Goes by the letter, and by its place on a keyboard without Latin letters. */
export const isTalkKey = ({ key, code, ctrlKey, altKey, shiftKey, metaKey }: Pressed) =>
  ctrlKey && !altKey && !shiftKey && !metaKey && (/^[a-z]$/i.test(key) ? key.toLowerCase() === 'd' : code === 'KeyD')

export const joined = (...parts: string[]) => parts.map((part) => part.trim()).filter(Boolean).join(' ')
