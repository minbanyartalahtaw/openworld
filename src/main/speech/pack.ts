import { createHash } from 'node:crypto'
import { mkdir, open, readFile, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'

export interface Pack { name: string; url: string; size: number; sum: string }
export type Get = (url: string, signal: AbortSignal) => Promise<Response>

export const englishPack: Pack = {
  name: 'en-ru-uk.tzf.gz',
  url: 'https://huggingface.co/TelegramMessenger/TinyASR/resolve/0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239/models/en-ru-uk.tzf.gz',
  size: 33_400_935,
  sum: '5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53'
}
const patience = 30_000

export async function fetchPack(folder: string, pack: Pack, get: Get, heard: (part: number) => void): Promise<void> {
  await mkdir(folder, { recursive: true })
  const half = join(folder, `${pack.name}.part`)
  const stop = new AbortController()
  const wait = () => setTimeout(() => stop.abort(new Error('The download stands still')), patience)
  let timer = wait()
  try {
    const reply = await get(pack.url, stop.signal)
    if (!reply.ok || !reply.body) throw new Error(`The server answered ${reply.status}`)
    const [file, sum] = [await open(half, 'w'), createHash('sha256')]
    let size = 0
    try {
      for await (const bytes of reply.body as unknown as AsyncIterable<Uint8Array>) {
        clearTimeout(timer)
        timer = wait()
        size += bytes.length
        if (size > pack.size) throw new Error('The file is too large')
        sum.update(bytes)
        await file.writeFile(bytes)
        heard(Math.floor((size / pack.size) * 100))
      }
      await file.sync()
    } finally {
      await file.close()
    }
    if (size !== pack.size || sum.digest('hex') !== pack.sum) throw new Error('The file is not the expected one')
    await rename(half, join(folder, pack.name))
  } finally {
    clearTimeout(timer)
    await rm(half, { force: true })
  }
}

export async function readPack(folder: string, pack: Pack): Promise<Uint8Array | null> {
  const file = join(folder, pack.name)
  const bytes = await readFile(file).catch(() => null)
  if (bytes && createHash('sha256').update(bytes).digest('hex') === pack.sum) return bytes
  await rm(file, { force: true })
  return null
}
