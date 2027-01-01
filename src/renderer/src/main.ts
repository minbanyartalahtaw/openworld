import '@fontsource/lilita-one'
import '@fontsource-variable/rubik'
import { loadInbox } from './state/inbox'
import { loadPhotos } from './state/photos'
import { api, loadTown } from './state/store'
import { startLive } from './state/live'
import { brains, loadSettings } from './state/mind'
import { loadPurse } from './state/purse'
import { loadTerminals } from './state/terminal'
import { clock, restore, save, saver } from './state/town'
import { startUi } from './ui'
import { makeIcons } from './ui/icons'
import './ui/style.css'
import { Game } from './world/game'
import './world/homes'

// Main waits for this answer before it closes the window, so a change from a moment ago is not lost.
let store = () => saver.flush()
api().on('app:closing', () => { void store().then(() => api().app.readyToClose()) })

const start = async () => {
  const { saved, problems } = await loadTown()
  await Promise.all([loadSettings(), loadPurse(), loadPhotos().catch((error: unknown) => console.error('The photos could not be read', error))])
  loadTerminals().catch((error: unknown) => console.error('The terminal could not be checked', error))
  if (!restore(saved)) {
    if (saved.town) await api().town.setAside()
    save()
  }
  await loadInbox()
  const { opens } = brains.settings
  if (opens !== 'last' && opens !== clock.time) {
    clock.time = opens
    save()
  }
  problems.push(...await api().app.problems())
  // Building the town blocks the window for a moment, so let "Opening town…" appear first.
  await new Promise((resolve) => setTimeout(resolve, 40))
  makeIcons()
  const game = new Game(document.querySelector<HTMLCanvasElement>('#world')!, document.querySelector<HTMLElement>('#labels')!)
  const shell = startUi(game)
  await startLive(shell.ears)
  store = shell.store
  addEventListener('pagehide', () => void store())
  document.addEventListener('visibilitychange', () => { if (document.hidden) void store() })
  document.querySelector('#opening')!.classList.add('done')
  if (problems.length) shell.warn(problems)
}

start().catch((error: unknown) => {
  console.error('Could not open the town', error)
  const drawn = document.createElement('canvas').getContext('webgl2')
  document.querySelector('#opening')!.textContent = drawn
    ? 'The town could not open. Nothing was deleted. Please restart the app.'
    : 'This computer has no 3D graphics for the town. Update its graphics driver, or turn on 3D in your virtual machine.'
})
