import { limits } from '../../../shared/town'
import { api } from './store'

const photos = new Map<string, string>()
export const photoOf = (agent: string) => photos.get(agent)

export const loadPhotos = async () => {
  for (const { agent, picture } of await api().photos.list()) photos.set(agent, picture)
}

const side = 256
/** The middle of a picture, as a small square. Null when the app cannot open the file. */
const squareOf = async (file: File): Promise<Uint8Array | null> => {
  const picture = await createImageBitmap(file, { resizeQuality: 'high' }).catch(() => null)
  if (!picture) return null
  try {
    const cut = Math.min(picture.width, picture.height)
    const canvas = new OffscreenCanvas(side, side)
    const pen = canvas.getContext('2d')!
    pen.imageSmoothingQuality = 'high'
    pen.drawImage(picture, (picture.width - cut) / 2, (picture.height - cut) / 2, cut, cut, 0, 0, side, side)
    const small = await canvas.convertToBlob({ type: 'image/webp', quality: 0.9 })
    return small.size <= limits.photo ? new Uint8Array(await small.arrayBuffer()) : null
  } finally {
    picture.close()
  }
}

/** Gives an agent a photo. False when the file is not a picture the app can open. */
export const savePhoto = async (agent: string, file: File): Promise<boolean> => {
  const picture = await squareOf(file)
  if (!picture) return false
  photos.set(agent, await api().photos.save({ agent, picture }))
  return true
}
export const dropPhoto = async (agent: string) => {
  await api().photos.remove({ agent })
  photos.delete(agent)
}
