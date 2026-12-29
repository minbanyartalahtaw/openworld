import type { PlanLimit } from '../../../shared/agent-events'
import { usedOf } from '../state/live'
import { brains, effective } from '../state/mind'
import { clockOf } from '../state/records'
import { api } from '../state/store'
import { type Resident, residents } from '../state/town'
import { safe } from './html'

const most = 4
const often = 5 * 60_000

let limits: PlanLimit[] = []
let asked = 0
let asking = false
let again = false
let soon = 0

const meter = ({ provider, name, short, left, resets }: PlanLimit) => {
  const when = resets ? ` Full again: ${clockOf(resets)}.` : ''
  const title = `${brains.providers.find((p) => p.id === provider)?.name ?? provider}: ${name}`
  return `<b role="img" tabindex="0" data-left="${left <= 10 ? 'last' : left <= 30 ? 'low' : 'good'}" style="--left:${left}%" aria-label="${safe(`${title}, ${left}% left.${when}`)}"><i>${left}<sup>%</sup></i><em>${safe(short)}</em><span><strong>${safe(title)}</strong>${left}% left.${when}</span></b>`
}
const meters = ({ mind }: Resident) => limits.filter(({ provider }) => provider === effective(mind).model.provider).slice(0, most).map(meter).join('')

/** The small meters in an agent's chat: what is left of the plan of the AI it uses. Without real numbers there are none. */
export const leftBox = (agent: Resident) => `<span class="meters" data-left-of="${agent.id}" role="group" aria-label="What is left of the AI plan">${meters(agent)}</span>`
const boxNow = () => document.querySelector<HTMLElement>('[data-left-of]')
export const drawLeft = () => {
  const box = boxNow()
  const agent = residents.find((r) => r.id === box?.dataset.leftOf)
  if (!box || !agent) return
  const html = meters(agent)
  if (box.innerHTML !== html) box.innerHTML = html
}
export const renewLeft = async () => {
  if (asking) return void (again = true)
  asking = true
  asked = Date.now()
  try {
    limits = await api().usage.left()
  } catch (error) {
    console.error('No plan limits', error)
    limits = limits.filter(({ resets }) => resets && resets > Date.now())
  }
  asking = false
  drawLeft()
  if (!again) return
  again = false
  await renewLeft()
}
/** After an answer. Many answers together count once. */
export const spentLeft = () => {
  clearTimeout(soon)
  soon = window.setTimeout(() => void renewLeft(), 4000)
}
/** Asks again when the numbers on the page are old. */
export const freshLeft = () => { if (!document.hidden && boxNow() && Date.now() - asked >= often) void renewLeft() }

const contextText = (id: string) => {
  const used = usedOf(id)
  return used === null ? 'Nothing yet' : `${used}% used<b class="ring" data-fill="${used >= 90 ? 'full' : used >= 70 ? 'high' : ''}" style="--used:${used}%" aria-hidden="true"></b>`
}
/** How full the conversation of an agent is, in its settings. */
export const contextRow = (id: string) => `<ul class="facts"><li><div><b>Context window</b><p>It will auto compact for you.</p></div><span data-context="${id}">${contextText(id)}</span></li></ul>`
export const drawContext = (id: string) => {
  const box = document.querySelector(`#panel [data-context="${id}"]`)
  if (box) box.innerHTML = contextText(id)
}
