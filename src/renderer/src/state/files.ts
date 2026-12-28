import type { FileKind, LibraryFile } from '../../../shared/town'
import { api } from './store'
import { nameOf } from './town'

export const kinds: Record<FileKind, { one: string; many: string; icon: string; tone: string }> = {
  text: { one: 'Document', many: 'Documents', icon: 'page', tone: '#2f9df4' }, picture: { one: 'Picture', many: 'Pictures', icon: 'picture', tone: '#ff7fb6' },
  table: { one: 'Table', many: 'Tables', icon: 'table', tone: '#20b978' }, other: { one: 'File', many: 'Other', icon: 'page', tone: '#9aa3ba' }
}
export const shared = 'shared'

/** The files in the Library, the newest first, as they were when it was last read. */
let list: LibraryFile[] = []
export const files = () => list
export const readFiles = async () => { list = await api().library.list() }

export const nameOfFile = ({ path }: LibraryFile) => path.split('/').at(-1)!
/** Who made a file. One that no agent made is yours. */
export const makerOf = ({ by }: LibraryFile) => (by ? nameOf(by) ?? 'an agent who left' : 'you')
/** The folders you or your agents have made in the Library. */
export const folders = () => [...new Set(list.map((f) => f.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b))

/** What to look for. `who` is an agent, or `shared` for the folder all agents use. Empty means everything. */
export interface Sift { word: string; kind: FileKind | ''; who: string; folder: string }
export const sifted = ({ word, kind, who, folder }: Sift) => {
  const wanted = word.trim().toLowerCase()
  return list.filter((f) => (!kind || f.kind === kind) && (!who || f.place === who || f.by === who) && (!folder || f.folder === folder)
    && (!wanted || `${f.path} ${f.folder}`.toLowerCase().includes(wanted)))
}

export const openFile = (id: number) => api().library.open({ id })
export const revealFile = (id: number) => api().library.reveal({ id })
export const openShared = () => api().library.openShared()
export const peekFile = (id: number) => api().library.read({ id })
export const setFolder = async (id: number, folder: string) => {
  await api().library.setFolder({ id, folder })
  const file = list.find((f) => f.id === id)
  if (file) file.folder = folder
}

export const sizeOf = ({ size }: LibraryFile) => (size < 1024 ? `${size} bytes` : size < 1024 * 1024 ? `${Math.round(size / 1024)} KB` : `${(size / 1024 / 1024).toFixed(1)} MB`)
export const dayOf = (when: number) => {
  const start = (t: number) => new Date(t).setHours(0, 0, 0, 0)
  const days = Math.round((start(Date.now()) - start(when)) / 86400000)
  return days < 1 ? 'Today' : days === 1 ? 'Yesterday' : new Date(when).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
}

/** The cells of one line of a table. Text in quotes can hold the comma itself. */
export const cells = (line: string, tab = false): string[] => {
  const out = ['']
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"' && quoted && line[i + 1] === '"') out[out.length - 1] += line[++i]
    else if (c === '"') quoted = !quoted
    else if (c === (tab ? '\t' : ',') && !quoted) out.push('')
    else out[out.length - 1] += c
  }
  return out
}
