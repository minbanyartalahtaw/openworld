import { type Kind, dayOf, files, kinds } from '../state/files'
import { library, residents, save } from '../state/town'
import { button, face, find, pic, safe } from './html'
import type { Shell } from './shell'

/** The Library: every file agents make. */
export const makeLibrary = ({ panel, open }: Shell) => {
  let [sought, type, by] = ['', '' as Kind | '', '']
  const fileRows = () => {
    const all = files()
    const some = all.filter((f) => f.name.toLowerCase().includes(sought.trim().toLowerCase()) && (!type || f.kind === type) && (!by || f.who === by)).sort((a, b) => b.when - a.when)
    return some.map((f) => `<li class="agent" style="--team:${kinds[f.kind].tone}">${pic(kinds[f.kind].icon)}<div><b>${safe(f.name)}</b><span>${f.sample ? '<i class="chip later">Sample</i> ' : ''}By ${safe(f.maker)}. ${dayOf(f.when)}</span></div>${button('Open', 'go', `data-file="${f.id}" aria-label="Open ${safe(f.name)}"`)}</li>`).join('') || '<li>No file like that.</li>'
  }
  const list = () => {
    const all = files()
    const makers = new Map(all.map((f) => [f.who, f.maker]))
    if (!makers.has(by)) by = ''
    if (!all.length) return open('files', 'Library', pic('book'), `<div class="bare">${pic('library')}<h3>No files yet</h3><p>${residents.length ? 'When an agent makes a file, it lands here. You see who made it and when.' : 'Create an agent first. Every file it makes lands here, with its name and the day.'}</p><div class="ask">${button('Show samples', 'info', 'data-samples')}${residents.length ? '' : button('Create New Agent', 'main', 'data-shape=""', 'group')}</div></div>`, 'Agents cannot make real files yet. Samples show how it will look.')
    open('files', 'Library', pic('book'), `<div class="sift"><input class="field" id="search" aria-label="Search files" placeholder="Search files" value="${safe(sought)}"><select class="field" id="maker" aria-label="Made by"><option value="">All agents</option>${[...makers].map(([id, name]) => `<option value="${safe(id)}" ${id === by ? 'selected' : ''}>${safe(name)}</option>`).join('')}</select></div>
      <div class="seg" role="group" aria-label="Kind of file">${[['', 'All'], ...Object.entries(kinds).map(([id, k]) => [id, k.many])].map(([id, text]) => `<button data-kind="${id}" aria-pressed="${type === id}">${text}</button>`).join('')}</div>
      <ul class="places tall">${fileRows()}</ul><div class="ask">${button('Hide samples', 'plain', 'data-samples')}</div>`, 'These are samples. Agents cannot make real files yet.')
  }
  const show = (id: string) => {
    const f = files().find((o) => o.id === id)
    if (!f) return list()
    const [head, ...lines] = f.kind === 'table' ? f.body.split('\n').map((l) => l.split('|').map(safe)) : []
    const body = f.kind === 'text' ? `<div class="brief leaf" tabindex="0">${safe(f.body)}</div>` : f.kind === 'picture' ? `<div class="shot">${f.body}</div>` : `<div class="grid" tabindex="0"><table><thead><tr>${head.map((t) => `<th>${t}</th>`).join('')}</tr></thead><tbody>${lines.map((l) => `<tr>${l.map((t) => `<td>${t}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    const maker = residents.find((r) => r.id === f.who)
    open(`file ${id}`, safe(f.name), pic(kinds[f.kind].icon), `<p class="made">${maker ? face(maker) : ''}<span>${kinds[f.kind].one} by <b>${safe(f.maker)}</b>. ${dayOf(f.when)}</span></p>${body}<div class="ask">${button('All files', 'plain', 'data-open="library"')}${maker ? button('Talk', 'go', `data-talk="${maker.id}"`) : ''}</div>`, f.sample ? 'This is a sample, not real work from an agent.' : '')
  }
  const reset = (sift: { type?: Kind | ''; by?: string } = {}) => {
    ;[sought, type, by] = ['', sift.type ?? '', sift.by ?? '']
    list()
  }
  /** Opens the Library from one of its shelves: a kind of file, or `who` for the maker list. */
  const shelf = (name: string) => {
    reset({ type: name in kinds ? name as Kind : '' })
    if (name === 'who') panel.querySelector<HTMLElement>('#maker')?.focus()
  }
  const sift = (change: { word?: string; type?: string; by?: string }) => {
    sought = change.word ?? sought
    type = (change.type ?? type) as Kind | ''
    by = change.by ?? by
    find('#panel .places').innerHTML = fileRows()
  }
  const toggleSamples = () => {
    library.samples = !library.samples
    save()
    reset()
  }
  return { list, show, shelf, sift, reset, toggleSamples }
}
