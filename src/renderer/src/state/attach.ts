import { type Sending, limits } from '../../../shared/town'
import { api } from './store'

export interface Piece extends Sending { id: number; size: number; src: string; ready: boolean }

const drafts = new Map<string, Piece[]>()
let last = 0

export const piecesOf = (chat: string) => drafts.get(chat) ?? []
export const allReady = (chat: string) => piecesOf(chat).every(({ ready }) => ready)
export const letGo = (pieces: Piece[]) => { for (const { src } of pieces) if (src) URL.revokeObjectURL(src) }

export const takePieces = (chat: string) => {
  const pieces = piecesOf(chat)
  drafts.delete(chat)
  return pieces
}
export const putBack = (chat: string, pieces: Piece[]) => { if (pieces.length) drafts.set(chat, [...pieces, ...piecesOf(chat)]) }
export const detach = (chat: string, id: number) => {
  letGo(piecesOf(chat).filter((one) => one.id === id))
  drafts.set(chat, piecesOf(chat).filter((one) => one.id !== id))
}

const longSide = 1568
const viewOf = async (file: File): Promise<Uint8Array | null> => {
  if (!file.type.startsWith('image/')) return null
  const picture = await createImageBitmap(file).catch(() => null)
  if (!picture) return null
  try {
    for (const [side, quality] of [[longSide, 0.9], [longSide, 0.7], [1024, 0.7], [768, 0.5]]) {
      const scale = Math.min(1, side / Math.max(picture.width, picture.height))
      const canvas = new OffscreenCanvas(Math.max(1, Math.round(picture.width * scale)), Math.max(1, Math.round(picture.height * scale)))
      canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height)
      const small = await canvas.convertToBlob({ type: 'image/webp', quality })
      if (small.type === 'image/webp' && small.size <= limits.view) return new Uint8Array(await small.arrayBuffer())
    }
    return null
  } finally {
    picture.close()
  }
}

const mega = (bytes: number) => `${Math.round(bytes / 1_000_000)} MB`
const two = (n: number) => String(n).padStart(2, '0')
const nameFor = ({ name, type }: File) => {
  if (name && !/^image\.\w+$/.test(name)) return name
  const now = new Date()
  return `Photo ${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}.${two(now.getMinutes())}.${name.split('.')[1] ?? type.split('/')[1] ?? 'png'}`
}

export const attach = async (chat: string, files: File[], changed: () => void): Promise<string> => {
  const problems = new Set<string>()
  const added: [Piece, File][] = []
  for (const file of files) {
    const now = piecesOf(chat)
    if (file.size > limits.file) problems.add(`“${file.name}” is larger than ${mega(limits.file)}, so it was not attached.`)
    else if (now.length >= limits.files) problems.add(`A message can have ${limits.files} files at most.`)
    else if (now.reduce((sum, one) => sum + one.size, file.size) > limits.allFiles) problems.add(`The files of one message can have ${mega(limits.allFiles)} together at most.`)
    else {
      const piece: Piece = { id: ++last, name: nameFor(file), size: file.size, bytes: new Uint8Array(), view: null, src: '', ready: false }
      drafts.set(chat, [...now, piece])
      added.push([piece, file])
    }
  }
  if (added.length) changed()
  for (const [piece, file] of added) {
    try {
      piece.bytes = new Uint8Array(await file.arrayBuffer())
      piece.view = await viewOf(file)
      if (piece.view && piecesOf(chat).includes(piece)) piece.src = URL.createObjectURL(new Blob([new Uint8Array(piece.view)], { type: 'image/webp' }))
      piece.ready = true
    } catch (error) {
      console.error(error)
      detach(chat, piece.id)
      problems.add(`“${file.name}” could not be read, so it was not attached. Folders cannot be attached.`)
    }
    changed()
  }
  return [...problems].join(' ')
}

const most = 80
const seen = new Map<number, string>()
export const photoNow = (id: number) => seen.get(id)
export const readPhoto = async (id: number) => {
  const known = seen.get(id) ?? await api().messages.picture({ id })
  if (!known) return null
  seen.delete(id)
  seen.set(id, known)
  if (seen.size > most) seen.delete(seen.keys().next().value!)
  return known
}
