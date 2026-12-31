import { parentPort } from 'node:worker_threads'
import type { Heard } from '../../shared/speech'
import { Engine } from './engine'
import type { Answer, Question } from './listener'

let engine: Engine | null = null

const answer = (question: Question): Heard => {
  if (question.type === 'open') {
    engine = new Engine(question.files, question.language)
    return { fixed: '', loose: '' }
  }
  if (!engine) throw new Error('The speech engine is not open')
  return question.type === 'push' ? engine.push(question.sound) : engine.finish()
}

parentPort!.on('message', ({ id, question }: { id: number; question: Question }) => {
  const send = (reply: Answer) => parentPort!.postMessage(reply)
  try {
    send({ id, heard: answer(question) })
  } catch (error) {
    send({ id, problem: String(error) })
  }
})
