import '@fontsource/lilita-one'
import '@fontsource-variable/rubik'
import { localTownStore } from './state/store'
import { restore, saver } from './state/town'
import { startUi } from './ui'
import { makeIcons } from './ui/icons'
import './ui/style.css'
import { Game } from './world/game'

const start = async () => {
  restore(await localTownStore.load())
  // Building the town blocks the window for a moment, so let "Opening town…" appear first.
  await new Promise((resolve) => setTimeout(resolve, 40))
  makeIcons()
  const game = new Game(document.querySelector<HTMLCanvasElement>('#world')!, document.querySelector<HTMLElement>('#labels')!)
  const shell = startUi(game)
  addEventListener('pagehide', () => saver.flush())
  document.addEventListener('visibilitychange', () => { if (document.hidden) saver.flush() })
  document.querySelector('#opening')!.classList.add('done')
  if (import.meta.env.DEV) await (await import('./ui/dev')).startDev(shell)
}

start().catch((error: unknown) => {
  console.error('Could not open the town', error)
  document.querySelector('#opening')!.textContent = 'The town could not open. Please restart the app.'
})
