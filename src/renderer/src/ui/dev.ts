import { formatAppLine } from '../../../shared/version'
import { blankAgent, dropAgents, freeSlot, limit, residents, saveAgent } from '../state/town'
import type { Shell } from './shell'

/** Frame rate, app info and a button that fills the town. Loaded only by `npm run dev`. */
export const startDev = async ({ game, apply }: Shell) => {
  const box = document.createElement('div')
  box.id = 'dev'
  const line = () => box.appendChild(document.createElement('div'))
  const fps = line()
  const info = line()
  const fill = box.appendChild(document.createElement('button'))
  fill.className = 'btn plain'
  document.body.append(box)

  let [frames, since] = [game.frames, performance.now()]
  setInterval(() => {
    const now = performance.now()
    fps.textContent = `${Math.round(((game.frames - frames) * 1000) / (now - since))} fps`
    ;[frames, since] = [game.frames, now]
  }, 1000)

  const tests = () => residents.filter((r) => r.id.startsWith('a-test-')).map((r) => r.id)
  const label = () => { fill.textContent = tests().length ? 'Remove test agents' : `Fill to ${limit} agents` }
  fill.addEventListener('click', () => {
    if (tests().length) dropAgents(tests())
    else for (let slot = freeSlot(); residents.length < limit && slot !== undefined; slot = freeSlot()) {
      const name = `Test ${slot + 1}`
      if (!saveAgent({ ...blankAgent(slot), id: `a-test-${slot}`, name, instructions: 'A test agent.' })) break
    }
    apply()
    label()
  })
  label()
  info.textContent = formatAppLine(await window.openworld.app.info())
}
