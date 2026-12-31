import type { Worker } from 'node:worker_threads'
import type { Heard } from '../../shared/speech'
import type { EngineFiles } from './engine'

export type Question = { type: 'open'; files: EngineFiles; language: string } | { type: 'push'; sound: Float32Array } | { type: 'finish' }
export type Answer = { id: number; heard: Heard } | { id: number; problem: string }
export type Helper = Pick<Worker, 'on' | 'postMessage' | 'terminate'>

export class Listener {
  private waiting = new Map<number, { done: (heard: Heard) => void; fail: (error: Error) => void }>()
  private last = 0
  private broken: Error | null = null

  constructor(private helper: Helper, files: EngineFiles, language: string) {
    helper.on('message', (reply: Answer) => {
      const asked = this.waiting.get(reply.id)
      this.waiting.delete(reply.id)
      if ('heard' in reply) asked?.done(reply.heard)
      else asked?.fail(new Error(reply.problem))
    })
    helper.on('error', (error: unknown) => this.fail(error instanceof Error ? error : new Error(String(error))))
    helper.on('exit', () => this.fail(new Error('The speech engine was closed')))
    this.ask({ type: 'open', files, language }).catch((error: Error) => this.fail(error))
  }

  push(sound: Float32Array): Promise<Heard> {
    return this.ask({ type: 'push', sound })
  }

  finish(): Promise<Heard> {
    return this.ask({ type: 'finish' })
  }

  close(): void {
    this.fail(new Error('The speech engine was closed'))
    void this.helper.terminate()
  }

  private ask(question: Question): Promise<Heard> {
    if (this.broken) return Promise.reject(this.broken)
    const id = ++this.last
    return new Promise((done, fail) => {
      this.waiting.set(id, { done, fail })
      this.helper.postMessage({ id, question })
    })
  }

  private fail(error: Error): void {
    this.broken ??= error
    for (const { fail } of this.waiting.values()) fail(this.broken)
    this.waiting.clear()
  }
}
