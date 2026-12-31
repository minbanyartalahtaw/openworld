import type { Heard } from '../../shared/speech'

export interface Word { text: string; join?: boolean }
export type SpeechEvent = { type: 'commit'; words: Word[] } | { type: 'partial'; open: Word[]; tail: Word[] } | { type: 'eou' }

const written = (before: string, words: Word[]): string =>
  words.reduce((all, { text, join }) => `${all}${all && !join ? ' ' : ''}${text}`, before)

export class Words {
  private fixed = ''
  private open: Word[] = []

  take(events: SpeechEvent[]): Heard {
    for (const event of events) {
      if (event.type === 'commit') {
        this.fixed = written(this.fixed, event.words)
        this.open = []
      } else if (event.type === 'partial') this.open = [...event.open, ...event.tail]
    }
    return { fixed: this.fixed, loose: written(this.fixed, this.open).slice(this.fixed.length) }
  }
}
