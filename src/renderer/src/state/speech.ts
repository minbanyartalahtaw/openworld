import { type Heard, type SpeechPack, longestTalk, mostSound, noSpeech, soundRate } from '../../../shared/speech'
import { api } from './store'
import tap from './tap.js?url&no-inline'

export const speechPack: SpeechPack = { ...noSpeech }
export const startSpeech = async (heard: () => void) => {
  const take = (now: SpeechPack) => {
    Object.assign(speechPack, now)
    heard()
  }
  api().on('speech:changed', take)
  take(await api().speech.load())
}

export interface Talk extends Heard { key: string; step: 'opening' | 'listening' | 'ending' }
export interface Ears {
  changed: () => void
  done: (key: string, text: string, problem: string) => void
}

const lastWords = 250
const broken = 'Listening stopped because of a problem. What you said before is in the message box.'
const reasons: Record<string, string> = {
  NotAllowedError: 'The app may not use the microphone. Allow it in the settings of your computer and try again.',
  NotFoundError: 'No microphone was found. Connect one and try again.',
  NotReadableError: 'The microphone could not be opened. Another app may be using it.'
}
const reasonOf = (error: unknown) => (error instanceof DOMException && reasons[error.name]) || 'The microphone could not be opened. Please try again.'

export const glue = (sounds: Float32Array[]) => {
  const all = new Float32Array(sounds.reduce((sum, { length }) => sum + length, 0))
  sounds.reduce((at, sound) => {
    all.set(sound, at)
    return at + sound.length
  }, 0)
  return all
}

let now: Talk | null = null
let end: (problem?: string) => void = () => {}
export const talking = (): Readonly<Talk> | null => now
export const stopTalk = () => end()

const openMicrophone = async (hear: (sound: Float32Array) => void, lost: () => void) => {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } })
  const audio = new AudioContext({ sampleRate: soundRate })
  const close = () => {
    stream.getTracks().forEach((track) => track.stop())
    void audio.close()
  }
  try {
    await audio.audioWorklet.addModule(tap)
    const node = new AudioWorkletNode(audio, 'tap', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' })
    node.port.onmessage = ({ data }: MessageEvent<Float32Array>) => hear(data)
    audio.createMediaStreamSource(stream).connect(node)
    stream.getAudioTracks()[0].addEventListener('ended', lost)
    await audio.resume()
  } catch (error) {
    close()
    throw error
  }
  return close
}

export const startTalk = async (key: string, ears: Ears) => {
  if (now) return
  const talk: Talk = { key, step: 'opening', fixed: '', loose: '' }
  now = talk
  const sounds: Float32Array[] = []
  let sending: Promise<void> | null = null
  let close = () => {}
  let timer = 0
  const isOver = () => talk.step === 'ending'

  const send = async () => {
    while (sounds.length) {
      Object.assign(talk, await api().speech.push({ sound: glue(sounds.splice(0, mostSound / soundRate * 10)) }))
      ears.changed()
    }
  }
  const flush = () => (sending ??= send().finally(() => { sending = null }))
  const finish = (text: string, problem: string) => {
    now = null
    ears.done(key, text, problem)
  }
  const halt = async (listened: boolean, problem: string) => {
    if (isOver()) return
    talk.step = 'ending'
    clearTimeout(timer)
    ears.changed()
    if (!listened) return
    await new Promise((go) => setTimeout(go, lastWords))
    close()
    try {
      await flush()
      finish(await api().speech.stop(), problem)
    } catch (error) {
      console.error('Listening stopped', error)
      api().speech.stop().catch(() => {})
      finish(`${talk.fixed}${talk.loose}`.trim(), problem || broken)
    }
  }
  end = () => void halt(false, '')
  ears.changed()

  try {
    const opened = await api().speech.start()
    if (opened !== 'ready') return finish('', opened === 'blocked' ? isOver() ? '' : reasons['NotAllowedError'] : speechPack.problem)
    close = await openMicrophone((sound) => {
      sounds.push(sound)
      flush().catch(() => void halt(true, broken))
    }, () => void halt(true, 'The microphone was disconnected. What you said before is in the message box.'))
  } catch (error) {
    if (!isOver()) console.error('The microphone could not be opened', error)
    api().speech.stop().catch(() => {})
    return finish('', isOver() ? '' : reasonOf(error))
  }
  if (isOver()) {
    close()
    api().speech.stop().catch(() => {})
    return finish('', '')
  }
  talk.step = 'listening'
  end = () => void halt(true, '')
  timer = window.setTimeout(() => void halt(true, 'Recording stops after 5 minutes. What you said is in the message box.'), longestTalk)
  ears.changed()
}
