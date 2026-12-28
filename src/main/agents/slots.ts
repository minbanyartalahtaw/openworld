/** Lets only so many agents work at once. The others wait in line, first come, first served. */
export class Slots {
  private busy = 0
  private line: (() => void)[] = []

  constructor(private size: number) {}

  get full(): boolean {
    return this.busy >= this.size
  }

  resize(size: number): void {
    this.size = size
    this.next()
  }

  /** Waits for a place. Answers false when `signal` ended the wait, and then no place was taken. */
  take(signal: AbortSignal): Promise<boolean> {
    if (signal.aborted) return Promise.resolve(false)
    return new Promise((resolve) => {
      const enter = (): void => {
        signal.removeEventListener('abort', giveUp)
        this.busy++
        resolve(true)
      }
      const giveUp = (): void => {
        this.line = this.line.filter((one) => one !== enter)
        resolve(false)
      }
      signal.addEventListener('abort', giveUp, { once: true })
      this.line.push(enter)
      this.next()
    })
  }

  leave(): void {
    this.busy--
    this.next()
  }

  private next(): void {
    while (this.line.length && !this.full) this.line.shift()!()
  }
}
