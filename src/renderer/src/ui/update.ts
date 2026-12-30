import type { Update } from '../../../shared/update'
import { anyWorking } from '../state/live'
import { api } from '../state/store'
import { startUpdate, update } from '../state/update'
import { button, find, safe } from './html'
import type { Shell } from './shell'

const onButton = ({ step, version, part }: Update) =>
  step === 'found' ? `Update to ${version}` : step === 'loading' ? `Downloading ${part}%` : step === 'installing' ? 'Installing…' : step === 'ready' ? 'Restart to update' : ''

const inWords = ({ step, version, part, password, problem }: Update) => problem || {
  off: 'This copy of the app does not update itself. To update, install the newer version by hand.',
  none: 'You have the newest version.',
  checking: 'Looking for a newer version…',
  found: `Version ${version} is here.${password ? ' You have to give the password of your computer to install it.' : ''}`,
  loading: `Downloading version ${version}: ${part}%`,
  installing: `Installing version ${version}.${password ? ' Your computer may ask for your password.' : ''}`,
  ready: `Version ${version} is installed. Restart the app to use it.`
}[step]

export const aboutUpdate = (now: Update) => {
  const act = now.step === 'none' ? 'Check for updates' : now.step === 'found' || now.step === 'ready' ? onButton(now) : ''
  return `<p>${safe(inWords(now))}</p>${act ? `<div class="ask">${button(safe(act), 'go', 'id="renew" data-update')}</div>` : ''}`
}

export const makeUpdate = ({ ask, attempt, leaveOpen, tell, hush }: Shell, renew: () => void) => {
  const sign = find('#update')
  let said = ''

  const draw = () => {
    const text = onButton(update)
    const still = update.step === 'loading' || update.step === 'installing'
    sign.hidden = !text
    sign.innerHTML = `<span>${safe(text)}</span>`
    sign.classList.toggle('loading', still)
    sign.style.setProperty('--part', `${update.part}%`)
    sign.setAttribute('aria-disabled', String(still))
    if (update.problem && update.problem !== said && update.step === 'found') tell(update.problem)
    if (said && update.step === 'loading') hush()
    said = update.problem
    renew()
  }
  const restart = () => attempt(() => api().update.restart(), () => {})

  const press = () => {
    const { step } = update
    if (step === 'none') return attempt(() => api().update.check(), () => {})
    if (step === 'found') return attempt(() => api().update.start(), () => {})
    if (step !== 'ready' || leaveOpen()) return
    if (anyWorking()) ask('Restart now?', '<p>Some agents are still working. A restart stops them.</p>', 'Restart', restart, 'alert')
    else restart()
  }

  return { press, start: () => startUpdate(draw).catch((error: unknown) => console.error('No updates', error)) }
}
