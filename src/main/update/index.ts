import { type Update, noUpdate } from '../../shared/update'

export type Outcome = 'done' | 'refused' | 'locked' | 'failed'
export interface Source {
  password: boolean
  check(): Promise<string | null>
  load(heard: (part: number) => void): Promise<string>
  install(file: string): Promise<Outcome>
}

const problems = {
  check: 'Could not look for updates. Check your internet and try again.',
  load: 'The update could not be downloaded. Check your internet and try again.',
  refused: 'The update was not installed, because the password was not given.',
  locked: 'The app may not change its own file. Move the file to your home folder, open it there and try again.',
  failed: 'The update could not be installed. You can go on using this version.'
}

export class Updates {
  private now: Update

  constructor(private source: Source | null, private tell: (now: Update) => void) {
    this.now = { ...noUpdate, step: source ? 'none' : 'off', password: source?.password ?? false }
  }

  load(): Update {
    return { ...this.now }
  }

  async check(): Promise<void> {
    if (!this.source || this.now.step !== 'none') return
    this.turn({ step: 'checking', problem: '' })
    try {
      const version = await this.source.check()
      this.turn(version ? { step: 'found', version } : { step: 'none' })
    } catch (error) {
      console.error('Could not look for updates', error)
      this.turn({ step: 'none', problem: problems.check })
    }
  }

  async start(): Promise<void> {
    if (!this.source || this.now.step !== 'found') return
    this.turn({ step: 'loading', part: 0, problem: '' })
    let file: string
    try {
      file = await this.source.load((part) => {
        const whole = Math.min(100, Math.max(0, Math.floor(part)))
        if (this.now.step === 'loading' && whole > this.now.part) this.turn({ part: whole })
      })
    } catch (error) {
      console.error('Could not download the update', error)
      return this.turn({ step: 'found', problem: problems.load })
    }
    this.turn({ step: 'installing' })
    const outcome = await this.source.install(file).catch((error: unknown): Outcome => {
      console.error('Could not install the update', error)
      return 'failed'
    })
    this.turn(outcome === 'done' ? { step: 'ready' } : { step: 'found', problem: problems[outcome] })
  }

  isReady(): boolean {
    return this.now.step === 'ready'
  }

  private turn(changes: Partial<Update>): void {
    this.now = { ...this.now, ...changes }
    this.tell(this.load())
  }
}
