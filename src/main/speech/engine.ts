import { gunzipSync } from 'node:zlib'
import type { Heard } from '../../shared/speech'
import { type SpeechEvent, Words } from './words'

export interface EngineFiles { engine: Uint8Array; pause: Uint8Array; pack: Uint8Array }
type Call = (...values: number[]) => number
interface Machine {
  memory: { buffer: ArrayBuffer }
  tinyasr_alloc: Call
  tinyasr_dealloc: Call
  tinyasr_load: Call
  tinyasr_clock: Call
  tinyasr_session_new: Call
  tinyasr_session_push: Call
  tinyasr_session_finish: Call
}

interface Wasm {
  Module: new (bytes: Uint8Array) => object
  Instance: new (module: object, imports: Record<string, Record<string, () => number>>) => { exports: unknown }
}
const { Module, Instance } = (globalThis as unknown as { WebAssembly: Wasm }).WebAssembly
const noteSize = 512

export class Engine {
  private words = new Words()
  private machine: Machine
  private session: number

  constructor(files: EngineFiles, language: string) {
    this.machine = new Instance(new Module(files.engine), { env: { now: () => performance.now() / 1000 } }).exports as Machine
    const note = this.machine.tinyasr_alloc(noteSize)
    const [pack, pause] = [this.put(gunzipSync(files.pack)), this.put(gunzipSync(files.pause))]
    const model = this.machine.tinyasr_load(...pack, ...pause, note, noteSize)
    if (!model) throw new Error(this.read(note))
    this.machine.tinyasr_dealloc(...pack)
    const [name] = this.put(new TextEncoder().encode(`${language}\0`))
    this.memory()[note] = 0
    this.session = this.machine.tinyasr_session_new(model, name, this.machine.tinyasr_clock(), 1, 0, note, noteSize)
    if (!this.session) throw new Error(this.read(note))
  }

  push(sound: Float32Array): Heard {
    const at = this.machine.tinyasr_alloc(sound.byteLength)
    new Float32Array(this.machine.memory.buffer, at, sound.length).set(sound)
    const events = this.read(this.machine.tinyasr_session_push(this.session, at, sound.length))
    this.machine.tinyasr_dealloc(at, sound.byteLength)
    return this.take(events)
  }

  finish(): Heard {
    return this.take(this.read(this.machine.tinyasr_session_finish(this.session)))
  }

  private take(events: string): Heard {
    return this.words.take(events ? (JSON.parse(events) as SpeechEvent[]) : [])
  }

  private memory(): Uint8Array {
    return new Uint8Array(this.machine.memory.buffer)
  }

  private put(bytes: Uint8Array): [number, number] {
    const at = this.machine.tinyasr_alloc(bytes.length)
    this.memory().set(bytes, at)
    return [at, bytes.length]
  }

  private read(at: number): string {
    if (!at) return ''
    const memory = this.memory()
    return new TextDecoder().decode(memory.slice(at, memory.indexOf(0, at)))
  }
}
