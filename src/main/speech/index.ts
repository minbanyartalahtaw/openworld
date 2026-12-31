import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { type Heard, type Opened, type SpeechPack, noSpeech } from '../../shared/speech'
import { type Helper, Listener } from './listener'
import { type Get, type Pack, fetchPack, readPack } from './pack'

export interface Around {
  folder: string
  shipped: string
  pack: Pack
  get: Get
  helper: () => Helper
  allow: () => Promise<boolean>
  tell: (now: SpeechPack) => void
}

const silence = 20_000
const problems = {
  load: 'The speech pack could not be downloaded. Check your internet and try again.',
  damaged: 'The speech pack was damaged. Please download it again.'
}

export class Speech {
  private now: SpeechPack
  private listener: Listener | null = null
  private turn = 0
  private timer: NodeJS.Timeout | undefined

  constructor(private around: Around) {
    this.now = { ...noSpeech, step: existsSync(join(around.folder, around.pack.name)) ? 'ready' : 'none' }
  }

  get listening(): boolean {
    return this.listener !== null
  }

  load(): SpeechPack {
    return { ...this.now }
  }

  async download(): Promise<void> {
    if (this.now.step !== 'none') return
    this.change({ step: 'loading', part: 0, problem: '' })
    try {
      await fetchPack(this.around.folder, this.around.pack, this.around.get, (part) => { if (part > this.now.part) this.change({ part }) })
      this.change({ step: 'ready' })
    } catch (error) {
      console.error('Could not download the speech pack', error)
      this.change({ step: 'none', problem: problems.load })
    }
  }

  async start(): Promise<Opened> {
    this.close()
    const turn = this.turn
    if (this.now.step !== 'ready') return 'missing'
    const { folder, shipped, pack: wanted } = this.around
    const [pack, engine, pause] = await Promise.all([readPack(folder, wanted), readFile(join(shipped, 'tinyasr.wasm')), readFile(join(shipped, 'silero-vad.onnx.gz'))])
    if (!pack) {
      this.change({ step: 'none', problem: problems.damaged })
      return 'missing'
    }
    if (!(await this.around.allow()) || turn !== this.turn) return 'blocked'
    this.listener = new Listener(this.around.helper(), { engine, pause, pack }, 'en')
    this.wait()
    return 'ready'
  }

  async push(sound: Float32Array): Promise<Heard> {
    const listener = this.open()
    this.wait()
    return listener.push(sound)
  }

  async stop(): Promise<string> {
    const listener = this.open()
    clearTimeout(this.timer)
    try {
      const { fixed, loose } = await listener.finish()
      return `${fixed}${loose}`.trim()
    } finally {
      if (this.listener === listener) this.close()
    }
  }

  close(): void {
    this.turn += 1
    clearTimeout(this.timer)
    this.listener?.close()
    this.listener = null
  }

  private open(): Listener {
    if (!this.listener) throw new Error('Nobody is listening')
    return this.listener
  }

  private wait(): void {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.close(), silence)
  }

  private change(changes: Partial<SpeechPack>): void {
    this.now = { ...this.now, ...changes }
    this.around.tell(this.load())
  }
}
