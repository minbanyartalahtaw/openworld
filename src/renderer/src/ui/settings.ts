import { type ProviderInfo, type Settings, type UsageReport, type Way, type WayInfo, atOnceLimits, budgetLimits, pictures, textNames } from '../../../shared/agent-events'
import type { AppInfo } from '../../../shared/ipc'
import { limits, times } from '../../../shared/town'
import { brains, linked, loadProviders, modelOf, movedTo, saveSettings, townWith } from '../state/mind'
import { readUsage } from '../state/records'
import { api } from '../state/store'
import { residents } from '../state/town'
import { update } from '../state/update'
import { type Span, usageGraph, watchGraph } from './graph'
import { button, find, pic, safe } from './html'
import { type makeMind, lists, option, select, staffList } from './mind'
import type { Shell } from './shell'
import { aboutUpdate } from './update'

export type Section = 'ai' | 'agents' | 'usage' | 'general' | 'about'
const sections: [Section, string][] = [['ai', 'AI Provider'], ['agents', 'Agents'], ['usage', 'Usage and limits'], ['general', 'General'], ['about', 'Data and about']]
const budgets = [budgetLimits.least, 0.25, 0.5, 1, 2, 5, 10, budgetLimits.most]
const names: Record<Settings['opens' | 'text' | 'picture'], string> = {
  last: 'Same as last time', morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', midnight: 'Midnight',
  normal: 'Normal', large: 'Large', larger: 'Larger',
  auto: 'Automatic', low: 'Low', high: 'High'
}

const privacyNote = 'Your messages, and the files an agent reads, go to its AI provider.'

const costHelp = '<h3>How we calculate the cost</h3><p>We add up the tokens and the cost of every answer, from all your AI providers. It is an estimate, not a bill.</p><ul class="facts"><li><b>Plan or free model</b><span>Nothing extra to pay</span></li><li><b>API key</b><span>You pay the provider</span></li></ul>'

export const makeSettings = ({ panel, state, open, tell, attempt, touch, scroller, tally }: Shell, mind: ReturnType<typeof makeMind>, linkedAnew: () => void) => {
  let section: Section = 'ai'
  let report: UsageReport | null = null
  let span: Span = 7
  watchGraph(panel, () => report?.days.slice(-span) ?? [])
  let info: AppInfo | null = null

  let joining = ''
  let trouble = { at: '', text: '' }

  const wayBox = (p: ProviderInfo, { id, name, about, need, pay, models, careful }: WayInfo) => {
    const at = `${p.id} ${id}`
    const [on, busy, kept] = [p.way === id, joining === at, id === 'key' && p.key !== 'none']
    const [tone, chip] = busy ? ['make', 'Connecting…'] : !on ? ['', ''] : p.ready ? ['ready', 'Connected'] : ['bad', 'Not working']
    const keeps = !kept ? '' : p.key === 'saved' ? 'Your key is saved and locked.' : 'Your key is only kept until you close the app.'
    const form = `<form class="send" data-form="key" data-provider="${p.id}"><input class="field" type="password" autocomplete="off" spellcheck="false" maxlength="${limits.key}" aria-label="API key for ${safe(name)}" placeholder="Paste your API key">${button('Connect', 'go')}</form>`
    const acts = [
      on ? button('Disconnect', 'plain', `data-part="${p.id}"`) : kept ? button('Remove the key', 'plain', `data-unkey="${p.id}"`) : '',
      on && p.ready || id === 'key' && !kept ? '' : button(on ? 'Try again' : 'Connect', 'go', `${id === 'key' ? 'data-rekey' : 'data-join'}="${p.id}" aria-label="${on ? 'Try again' : 'Connect'}: ${safe(name)}"`)
    ].join('')
    const facts = [['You need', need], ['You pay', pay], ['Models', models], ['Careful', careful], ['Now', on && p.ready ? p.account : '']].flatMap(([title, text]) => text ? [`<span><b>${title}</b> ${safe(text)}</span>`] : []).join('')
    const tip = `why-${p.id}-${id}`
    const why = `<span class="differs"><button type="button" aria-label="About ${safe(name)}" aria-describedby="${tip}">!</button><span class="why-tip" role="tooltip" id="${tip}">${facts}</span></span>`
    return `<section class="way ${on ? 'on' : ''}" ${joining ? 'inert' : ''}><div class="who-is"><h3>${safe(name)} ${why}${chip ? `<b class="chip ${tone}">${chip}</b>` : ''}</h3><p>${safe(on && !p.ready ? p.account : about)}</p>${keeps ? `<p>${keeps}</p>` : ''}</div>${trouble.at === at ? `<p class="wrong" role="alert">${safe(trouble.text)}</p>` : ''}${id === 'key' && !kept ? form : ''}${acts ? `<div class="ask">${acts}</div>` : ''}</section>`
  }
  const services = () => brains.providers.map((p) => p.ways.map((way) => wayBox(p, way)).join('')).join('') || '<p>Looking for AI providers…</p>'
  const choices = (what: 'opens' | 'text' | 'picture', title: string, all: readonly Settings[typeof what][]) =>
    `<li><b>${title}</b><select class="field" id="pick-${what}" data-mind="${what}" aria-label="${title}">${all.map((one) => option(one, names[one], brains.settings[what])).join('')}</select></li>`

  const pages: Record<Section, () => [body: string, note?: string | undefined]> = {
    ai: () => [`<div id="services">${services()}</div>`, privacyNote],
    agents: () => {
      const { model, thinking, atOnce } = brains.settings
      const { least, most } = atOnceLimits
      const crowd = Array.from({ length: most - least + 1 }, (_, i) => option(String(i + least), String(i + least), String(atOnce))).join('')
      const off = linked() === 'no'
      return [`${off ? `<h3>Model</h3><p>No AI is connected. Connect one first, and then you can choose a model.</p><div class="ask">${button('Connect an AI', 'go', 'data-settings="ai"')}</div>` : ''}<div class="mind gap" data-of="town">${off ? '' : lists(model, thinking, model)}${select('atOnce', 'Agents working at once', crowd)}</div>${off || !residents.length ? '' : `<h3>Model for each agent</h3>${staffList()}`}`]
    },
    usage: () => {
      const { budget } = brains.settings
      const amounts = [...new Set([...budgets, budget])].sort((a, b) => a - b).map((n) => option(String(n), `$${n.toFixed(2)}`, String(budget))).join('')
      return [`${usageGraph(report?.days ?? null, span)}<div class="mind" data-of="town">${select('budget', 'Most one message may cost', amounts)}</div>${costHelp}`]
    },
    general: () => [`<ul class="staff" data-of="town">${choices('opens', 'Time of day when the app opens', ['last', ...times])}${choices('text', 'Text size', textNames)}${choices('picture', 'Picture quality', pictures)}</ul>`],
    about: () => [`<h3>Your data</h3><p>Your agents, chats, files and settings are saved in this folder on your computer.</p><p class="brief gap">${safe(info?.dataRoot ?? 'Looking…')}</p><div class="ask">${button('Open the folder', 'info', 'data-root')}</div>
      <h3>About</h3><ul class="facts"><li><b>App</b><span>${safe(info?.name ?? '')}</span></li><li><b>Version</b><span>${safe(info?.version ?? '')}</span></li></ul>
      <h3>Updates</h3>${aboutUpdate(update)}`]
  }

  const draw = () => {
    const [body, note] = pages[section]()
    open('choices', 'App Settings', pic('gear'), `<nav class="sides" aria-label="App Settings">${sections.map(([id, name]) => `<button id="side-${id}" data-settings="${id}" ${id === section ? 'aria-current="page"' : ''}>${name}</button>`).join('')}</nav><div class="pane"><h2>${sections.find(([id]) => id === section)![1]}</h2>${body}</div>`, note)
    panel.querySelector('.sides [aria-current]')!.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  const redraw = (where: Section) => { if (state.showing === 'choices' && section === where) draw() }

  const welcome = () => {
    const { model, thinking } = brains.settings
    const on = linked() === 'yes'
    open('connect', on ? 'Your AI is connected' : 'Connect an AI', pic('gear'), `<p class="top">${on ? 'Your agents can answer now. You can change this later in App Settings.' : 'Your agents need an AI to think and answer. Choose which one they may use. Nothing is connected until you press Connect.'}</p><div id="services">${services()}</div>${on ? `<h3>Choose a model</h3><div class="mind" data-of="town">${lists(model, thinking, model)}</div>` : ''}<div class="ask foot">${on ? button('Continue', 'main', state.trail.at(-1)?.page === 'manual' ? 'data-back' : 'data-close') : button('Not now', 'plain', 'data-close')}</div>`, privacyNote)
  }

  const typed = () => touch([...panel.querySelectorAll<HTMLInputElement>('#services input')].some((input) => input.value))
  const drawServices = () => {
    const box = panel.querySelector('#services')
    if (!box) return
    const at = document.activeElement
    const half = [...box.querySelectorAll('input')].filter((input) => input.value)
    box.innerHTML = services()
    for (const input of half) box.querySelector(`[data-provider="${input.form?.dataset.provider}"] input`)?.replaceWith(input)
    if (at instanceof HTMLElement && at.isConnected) at.focus()
    else panel.querySelector<HTMLElement>('.window')!.focus()
  }

  const refresh = () => loadProviders().then(() => {
    linkedAnew()
    const off = linked() === 'no'
    const gear = find('#gear')
    gear.classList.toggle('off', off)
    gear.title = off ? 'App Settings. No AI provider is connected.' : 'App Settings'
    gear.setAttribute('aria-label', gear.title)
    tally()
    drawServices()
    redraw('agents')
    mind.redraw()
  }).catch((error: unknown) => console.error('No list of AI providers', error))

  const show = (next = section) => {
    if (state.showing === 'choices' && next === section) return
    section = next
    draw()
    scroller()!.scrollTop = 0
    if (section === 'ai' || section === 'agents') void refresh()
    if (section === 'usage') readUsage().then((now) => {
      report = now
      redraw('usage')
    }).catch((error: unknown) => console.error('No usage', error))
    if (section === 'about' && !info) api().app.info().then((now) => {
      info = now
      redraw('about')
    }).catch((error: unknown) => console.error('No app info', error))
  }

  const pick = (what: string, value: string) => {
    const { settings } = brains
    const model = what === 'model' && modelOf(value)
    const next = model ? townWith(settings, model) : { ...settings, [what]: what === 'atOnce' || what === 'budget' ? Number(value) : value }
    attempt(() => saveSettings(next).finally(() => {
      if (state.showing === 'connect') welcome()
      else redraw(section)
      mind.redraw()
    }), () => {})
  }

  /** Shows what is connected after a change. A key that is only half typed stays, unless `clear` is set. */
  const settle = async (clear: boolean) => {
    if (clear) {
      panel.querySelectorAll<HTMLInputElement>('#services input').forEach((input) => { input.value = '' })
      typed()
    }
    await refresh()
  }
  const connect = (provider: string, way: Way, key: string | null = null) => attempt(async () => {
    joining = `${provider} ${way}`
    trouble = { at: '', text: '' }
    drawServices()
    try {
      const result = await api().providers.connect({ provider, way, key })
      if (result.ok) {
        await settle(true)
        const next = movedTo(brains.settings, provider)
        if (next) await saveSettings(next).then(mind.redraw)
      }
      else trouble = { at: joining, text: result.text }
      return result
    } finally {
      joining = ''
      drawServices()
    }
  }, ({ ok, text }) => {
    if (!ok) return
    if (state.showing === 'connect') welcome()
    tell(text)
  })
  const drop = (work: () => Promise<void>, text: () => string) => attempt(async () => {
    trouble = { at: '', text: '' }
    await work()
    await settle(false)
  }, () => {
    if (state.showing === 'connect') welcome()
    tell(text())
  })
  const disconnect = (provider: string) => drop(() => api().providers.disconnect({ provider }), () => (linked() === 'yes' ? 'Disconnected. Agents that used it need another model now.' : 'Disconnected. Your agents cannot answer until you connect an AI again.'))
  const removeKey = (provider: string) => drop(() => api().providers.removeKey({ provider }), () => 'The key was removed.')

  const renew = () => redraw('about')
  const look = (days: Span) => {
    span = days
    redraw('usage')
  }

  return { show, renew, look, welcome, pick, connect, disconnect, removeKey, typed, refresh }
}
