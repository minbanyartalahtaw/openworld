import { formatAppLine } from '../../../shared/version'
import { limits } from '../../../shared/town'
import { blankAgent, dropAgents, freeSlot, residents, saveAgent } from '../state/town'
import type { Shell } from './shell'

/** What the agents this panel makes are told. It is also how the panel knows them again. */
const instructions = 'A test agent.'

/** Frame rate, app info and a button that fills the town. Loaded only by `npm run dev`. */
export const startDev = async ({ game, apply, attempt }: Shell) => {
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

  const tests = () => residents.filter((r) => r.instructions === instructions).map((r) => r.id)
  const label = () => { fill.textContent = tests().length ? 'Remove test agents' : `Fill to ${limits.agents} agents` }
  const toggle = async () => {
    if (tests().length) await dropAgents(tests())
    else for (let slot = freeSlot(); residents.length < limits.agents && slot !== undefined; slot = freeSlot()) {
      if (!await saveAgent({ ...blankAgent(slot), name: `Test ${slot + 1}`, instructions })) break
    }
  }
  fill.addEventListener('click', () => attempt(toggle, () => {
    apply()
    label()
  }))
  label()
  info.textContent = formatAppLine(await window.openworld.app.info())
}
