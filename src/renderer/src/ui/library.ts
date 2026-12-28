import type { FileKind, LibraryFile } from '../../../shared/town'
import { type Sift, cells, dayOf, files, folders, kinds, makerOf, nameOfFile, openFile, openShared, peekFile, readFiles, revealFile, setFolder, shared, sifted, sizeOf } from '../state/files'
import { limits } from '../../../shared/town'
import { residents } from '../state/town'
import { button, face, find, pic, safe } from './html'
import type { Shell } from './shell'

/** So many rows are drawn at once, however many files there are. */
const page = 200

/** The Library: every file the agents have, and those in the folder they share. */
export const makeLibrary = ({ panel, state, open, tell, attempt }: Shell) => {
  const all: Sift = { word: '', kind: '', who: '', folder: '' }
  let want = { ...all }
  let shown = page

  const row = (f: LibraryFile) => `<li class="agent file" style="--team:${kinds[f.kind].tone}" data-row="${f.id}">${pic(kinds[f.kind].icon)}<div><b>${safe(nameOfFile(f))}</b><span>By ${safe(makerOf(f))}. ${dayOf(f.at)}${f.place === shared ? '. Shared' : ''}${f.folder ? `. In ${safe(f.folder)}` : ''}</span></div><span class="pair">${button('More', 'info', `data-file="${f.id}" aria-label="More about ${safe(nameOfFile(f))}"`)}${f.opens ? button('Open', 'go', `data-launch="${f.id}" aria-label="Open ${safe(nameOfFile(f))}"`) : ''}</span></li>`
  const rows = () => {
    const some = sifted(want)
    const rest = some.length - shown
    return some.slice(0, shown).map(row).join('') + (rest > 0 ? `<li class="older">${button(`Show more (${rest} left)`, 'plain', 'data-more')}</li>` : '') || '<li>No file like that.</li>'
  }
  const choice = (id: string, now: string, text: string) => `<option value="${safe(id)}" ${id === now ? 'selected' : ''}>${safe(text)}</option>`
  const draw = () => {
    if (!files().length) return open('files', 'Library', pic('book'), `<div class="bare">${pic('library')}<h3>No files yet</h3><p>${residents.length ? 'Ask an agent to write something down for you, and the file shows up here.' : 'Create an agent first, so somebody can make some.'}</p><div class="ask">${residents.length ? button('Open the shared folder', 'info', 'data-common') : button('Create New Agent', 'main', 'data-shape=""', 'group')}</div></div>`, '')
    const makers = residents.filter((r) => files().some((f) => f.place === r.id || f.by === r.id))
    // What was chosen may be gone by now.
    if (want.who !== shared && !makers.some((r) => r.id === want.who)) want.who = ''
    if (!folders().includes(want.folder)) want.folder = ''
    open('files', 'Library', pic('book'), `<div class="sift"><input class="field" id="search" aria-label="Search files" placeholder="Search files" value="${safe(want.word)}"><select class="field" id="maker" aria-label="Made by">${choice('', want.who, 'All agents')}${makers.map((r) => choice(r.id, want.who, r.name)).join('')}${choice(shared, want.who, 'Shared folder')}</select></div>
      <div class="sorts"><div class="seg" role="group" aria-label="Kind of file">${[['', 'All'], ...Object.entries(kinds).map(([id, k]) => [id, k.many])].map(([id, text]) => `<button data-kind="${id}" aria-pressed="${want.kind === id}">${text}</button>`).join('')}</div>${folders().length ? `<select class="field" id="folder" aria-label="Library folder">${choice('', want.folder, 'All folders')}${folders().map((name) => choice(name, want.folder, name)).join('')}</select>` : ''}</div>
      <ul class="places tall">${rows()}</ul><div class="ask">${button('Open the shared folder', 'info', 'data-common')}</div>`, 'Double click a file to open it.')
  }
  const failed = (error: unknown) => {
    console.error('The Library could not be read', error)
    tell('The Library could not be read. Please try again.')
  }
  /** Shows the files as they are now. */
  const list = () => {
    draw()
    readFiles().then(() => { if (state.showing === 'files') draw() }).catch(failed)
  }
  /** Files came or went while the Library is open. What you type and how far you scrolled stays. */
  const heard = () => {
    if (state.showing !== 'files') return
    const empty = !files().length
    readFiles().then(() => {
      if (state.showing !== 'files') return
      if (empty || !files().length) draw()
      else find('#panel .places').innerHTML = rows()
    }).catch(failed)
  }

  const table = (text: string, tab: boolean) => {
    const [head, ...lines] = text.split(/\r?\n/).filter(Boolean).slice(0, 200).map((l) => cells(l, tab).slice(0, 30).map(safe))
    return head ? `<div class="grid" tabindex="0"><table><thead><tr>${head.map((t) => `<th>${t}</th>`).join('')}</tr></thead><tbody>${lines.map((l) => `<tr>${l.map((t) => `<td>${t}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''
  }
  const show = (id: number) => {
    const f = files().find((o) => o.id === id)
    if (!f) return list()
    const maker = residents.find((r) => r.id === f.by)
    const names = folders()
    open(`file ${id}`, safe(nameOfFile(f)), pic(kinds[f.kind].icon), `<p class="made">${maker ? face(maker) : ''}<span>${kinds[f.kind].one} by <b>${safe(makerOf(f))}</b>. ${dayOf(f.at)}, ${sizeOf(f)}${f.place === shared ? '. In the shared folder' : ''}</span></p><div id="peek"></div>
      <h3>Library folder</h3><form class="send" data-form="folder" data-id="${id}"><input class="field" id="label" list="labels" aria-label="Library folder" maxlength="${limits.folder}" value="${safe(f.folder)}" placeholder="None. Write a name, such as Recipes"><datalist id="labels">${names.map((name) => `<option value="${safe(name)}">`).join('')}</datalist>${button('Save', 'go')}</form><p class="note">This only sorts it in the Library. The file stays where it is.</p>
      <div class="ask">${maker ? button('Talk', 'plain', `data-talk="${maker.id}"`) : ''}${button('Show in folder', 'info', `data-reveal="${id}"`)}${f.opens ? button('Open', 'go', `data-launch="${id}"`) : ''}</div>`, f.opens ? '' : 'This kind of file could be a program, so it is not opened from here.')
    peekFile(id).then((peek) => {
      const box = state.showing === `file ${id}` && panel.querySelector('#peek')
      if (!box || !peek) return
      box.innerHTML = (f.kind === 'table' && table(peek.text, f.path.toLowerCase().endsWith('.tsv'))) || `<div class="brief leaf" tabindex="0">${safe(peek.text) || 'This file is empty.'}</div>`
      if (peek.cut) box.insertAdjacentHTML('beforeend', '<p class="note">This is only the beginning. Open the file to see all of it.</p>')
    }).catch((error: unknown) => console.error('No preview', error))
  }
  const reset = (change: Partial<Sift> = {}) => {
    want = { ...all, ...change }
    shown = page
    list()
  }
  /** Opens the Library from one of its shelves: a kind of file, or `who` for the maker list. */
  const shelf = (name: string) => {
    reset({ kind: name in kinds ? name as FileKind : '' })
    if (name === 'who') panel.querySelector<HTMLElement>('#maker')?.focus()
  }
  const sift = (change: Partial<Sift>) => {
    want = { ...want, ...change }
    shown = page
    find('#panel .places').innerHTML = rows()
  }

  const press = ({ launch, reveal, common, more, file }: DOMStringMap) => {
    const oops = (text: string) => (error: unknown) => {
      console.error(error)
      tell(text)
    }
    if (launch) openFile(Number(launch)).catch(oops('This file could not be opened. It may be gone, or this computer has no program for it.'))
    else if (reveal) revealFile(Number(reveal)).catch(oops('This file is not there any more.'))
    else if (common !== undefined) openShared().catch(oops('The folder could not be opened.'))
    else if (more !== undefined) {
      shown += page
      find('#panel .places').innerHTML = rows()
    } else if (file) show(Number(file))
    else return false
    return true
  }
  const label = (id: number, folder: string) => attempt(() => setFolder(id, folder), () => tell(folder ? `It is in “${folder}” now.` : 'It is in no folder now.'))

  panel.addEventListener('dblclick', (e) => {
    const target = e.target as HTMLElement
    const id = Number(target.closest<HTMLElement>('[data-row]')?.dataset.row)
    const f = !target.closest('button') && files().find((one) => one.id === id)
    if (f) press(f.opens ? { launch: String(id) } : { file: String(id) })
  })
  return { list, show, shelf, sift, reset, heard, press, label }
}
