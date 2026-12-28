import { type ProviderInfo, type Settings, type UsageReport, atOnceLimits, budgetLimits, pictures, textNames } from '../../../shared/agent-events'
import type { AppInfo } from '../../../shared/ipc'
import { limits, times } from '../../../shared/town'
import { brains, loadProviders, modelOf, saveSettings, townWith } from '../state/mind'
import { readUsage } from '../state/records'
import { api } from '../state/store'
import { button, find, pic, safe } from './html'
import { type makeMind, costNote, lists, option, select, sums } from './mind'
import type { Shell } from './shell'

export type Section = 'ai' | 'agents' | 'usage' | 'general' | 'about'
const sections: [Section, string, string][] = [['ai', 'star', 'AI service'], ['agents', 'group', 'Agents'], ['usage', 'table', 'Usage and limits'], ['general', 'hammer', 'General'], ['about', 'page', 'Data and about']]
const budgets = [budgetLimits.least, 0.25, 0.5, 1, 2, 5, 10, budgetLimits.most]
const names: Record<Settings['opens' | 'text' | 'picture'], string> = {
  last: 'Same as last time', morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', midnight: 'Midnight',
  normal: 'Normal', large: 'Large', larger: 'Larger',
  auto: 'Automatic', low: 'Low', high: 'High'
}

export const makeSettings = ({ panel, state, open, tell, attempt, touch, scroller }: Shell, mind: ReturnType<typeof makeMind>) => {
  let section: Section = 'ai'
  let report: UsageReport | null = null
  let info: AppInfo | null = null

  const keyBox = (p: ProviderInfo) => p.key === 'none'
    ? `<form class="send" data-form="key" data-provider="${p.id}"><input class="field" type="password" autocomplete="off" spellcheck="false" maxlength="${limits.key}" aria-label="API key for ${safe(p.name)}" placeholder="API key, if you want to use one">${button('Save key', 'go')}</form>`
    : `<p>${p.key === 'saved' ? 'Your API key is saved and locked by this computer.' : 'This computer has no safe place for keys, so your API key is only kept until you close the app.'}</p><div class="ask">${button('Remove the key', 'stop', `data-unkey="${p.id}"`)}</div>`
  const services = () => brains.providers.map((p) => `<h3>${safe(p.name)} <b class="chip ${p.ready ? 'ready' : 'make'}">${p.ready ? 'Ready' : 'Not signed in'}</b></h3><p>${safe(p.account)}</p>${keyBox(p)}`).join('') || '<p>Looking for AI services…</p>'
  const choices = (what: 'opens' | 'text' | 'picture', title: string, all: readonly Settings[typeof what][], about: string) =>
    `<h3>${title}</h3><div class="seg" role="group" aria-label="${title}">${all.map((one) => `<button id="pick-${what}-${one}" data-choice="${what}" value="${one}" aria-pressed="${brains.settings[what] === one}">${names[one]}</button>`).join('')}</div><p class="note">${about}</p>`

  const pages: Record<Section, () => [body: string, note?: string]> = {
    ai: () => [`<div id="services">${services()}</div>`, 'What you write to an agent, and the files it reads for you, go to the AI service you choose here. Everything else stays on this computer.'],
    agents: () => {
      const { model, thinking, atOnce } = brains.settings
      const { least, most } = atOnceLimits
      const crowd = Array.from({ length: most - least + 1 }, (_, i) => option(String(i + least), String(i + least), String(atOnce))).join('')
      return [`<p>For all agents. To choose something else for one agent, open its Settings.</p><div class="mind gap" data-of="town">${lists(model, thinking, model)}${select('atOnce', 'Agents working at once', crowd)}</div>`, 'More thinking helps with hard questions, but is slower and uses more.']
    },
    usage: () => {
      const { budget } = brains.settings
      const amounts = [...new Set([...budgets, budget])].sort((a, b) => a - b).map((n) => option(String(n), `$${n.toFixed(2)}`, String(budget))).join('')
      return [`<h3>Today</h3>${report ? sums(report.today) : '<p>Looking…</p>'}<h3>This month</h3>${report ? sums(report.month) : '<p>Looking…</p>'}<h3>Limit</h3><div class="mind" data-of="town">${select('budget', 'Most one message may cost', amounts)}<p>When one message reaches this limit, the agents stop.</p></div>`, costNote]
    },
    general: () => [choices('opens', 'Time of day when the app opens', ['last', ...times], 'You can still change the time in the town.')
      + choices('text', 'Text size', textNames, 'For windows, chats, buttons and the names in the town.')
      + choices('picture', 'Picture quality', pictures, 'Automatic fits the picture to the speed of your computer. Low is for slow computers. High always keeps the sharpest picture.')],
    about: () => [`<h3>Your data</h3><p>Your agents, chats, files and settings are saved in this folder on your computer.</p><p class="brief gap">${safe(info?.dataRoot ?? 'Looking…')}</p><div class="ask">${button('Open the folder', 'info', 'data-root')}</div>
      <h3>About</h3><ul class="facts"><li><b>App</b><span>${safe(info?.name ?? '')}</span></li><li><b>Version</b><span>${safe(info?.version ?? '')}</span></li></ul>`]
  }

  const draw = () => {
    const [body, note] = pages[section]()
    open('choices', 'Settings', pic('gear'), `<nav class="sides" aria-label="Settings">${sections.map(([id, icon, name]) => `<button id="side-${id}" data-settings="${id}" ${id === section ? 'aria-current="page"' : ''}>${pic(icon)}<span>${name}</span></button>`).join('')}</nav><div class="pane">${body}</div>`, note)
    panel.querySelector('.sides [aria-current]')!.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  const redraw = (where: Section) => { if (state.showing === 'choices' && section === where) draw() }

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
    const off = brains.providers.length > 0 && !brains.providers.some((p) => p.ready)
    const gear = find('#gear')
    gear.classList.toggle('off', off)
    gear.title = off ? 'Settings. No AI service is connected.' : 'Settings'
    gear.setAttribute('aria-label', gear.title)
    drawServices()
    redraw('agents')
    mind.redraw()
  }).catch((error: unknown) => console.error('No list of AI services', error))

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
    attempt(() => saveSettings(next).finally(() => redraw(section)), () => {})
  }

  const setKey = (provider: string, key: string | null) => attempt(() => api().providers.key({ provider, key }), () => {
    const input = panel.querySelector<HTMLInputElement>(`[data-provider="${provider}"] input`)
    if (input) input.value = ''
    if (state.showing === 'choices') typed()
    void refresh()
    tell(key ? 'The key is in use from now on.' : 'The key was removed.')
  })

  return { show, pick, setKey, typed, refresh }
}
