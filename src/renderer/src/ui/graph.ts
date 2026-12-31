import type { Sum } from '../../../shared/agent-events'
import { shortNumber, sumParts } from '../state/records'

/** The line graph of what all agents used, one point for each day. */

export const spans = [[7, '7 days'], [30, '1 month'], [60, '2 months']] as const
export type Span = (typeof spans)[number][0]
const stride: Record<Span, number> = { 7: 1, 30: 7, 60: 14 }

/** Round numbers from 0 up to the first one that is not below `most`. */
export const ticks = (most: number): number[] => {
  const rough = Math.max(most / 3, 1)
  const ten = 10 ** Math.floor(Math.log10(rough))
  const step = Math.ceil([1, 2, 5, 10].find((n) => n * ten >= rough)! * ten)
  return Array.from({ length: Math.max(Math.ceil(most / step), 1) + 1 }, (_, i) => i * step)
}

const total = (days: Sum[]): Sum => days.reduce((all, day) => ({ answers: all.answers + day.answers, tokens: all.tokens + day.tokens, usd: all.usd + day.usd }), { answers: 0, tokens: 0, usd: 0 })

const dayOf = (back: number, now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - back)
const nameOfDay = (back: number, now: Date, how: Intl.DateTimeFormatOptions) => (back ? dayOf(back, now).toLocaleDateString('en-GB', how) : 'Today')
const round = (n: number) => Math.round(n * 100) / 100
const topOf = (days: Sum[]) => ticks(Math.max(...days.map((d) => d.tokens))).at(-1)!
const spot = (days: Sum[], i: number) => [round(i / (days.length - 1) * 100), round(days[i].tokens / topOf(days) * 100)] as const

/** What the graph says about one day. */
export const tellDay = (days: Sum[], i: number, now = new Date()): [tokens: string, rest: string] => {
  const [answers, tokens, cost] = sumParts(days[i])
  return [tokens.join(' '), `${nameOfDay(days.length - 1 - i, now, { weekday: 'short', day: 'numeric', month: 'short' })} · ${answers.join(' ')} · ${cost[0]}`]
}

const plot = (days: Sum[], span: Span, now: Date) => {
  const last = days.length - 1
  const marks = ticks(Math.max(...days.map((d) => d.tokens)))
  const line = days.map((_, i) => { const [x, y] = spot(days, i); return `${x} ${round(100 - y)}` }).join('L')
  const [x, y] = spot(days, last)
  const names = days.map((_, i) => ((last - i) % stride[span] ? '' : `<span style="--x:${spot(days, i)[0]}">${nameOfDay(last - i, now, span === 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' })}</span>`)).join('')
  return `<p class="what">Tokens per day</p><div class="plot" style="--x:${x};--y:${y}">${marks.map((n) => `<span class="mark" aria-hidden="true" style="--y:${round(n / marks.at(-1)! * 100)}"><b>${shortNumber(n)}</b></span>`).join('')}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="under" d="M0 100L${line}L100 100Z"/><path class="trend" d="M${line}"/></svg><i class="dot"></i><p class="day-tip" aria-hidden="true"><b></b><span></span></p><input type="range" id="day" min="0" max="${last}" value="${last}" aria-label="Day" aria-valuetext="${tellDay(days, last, now).join(', ')}"></div><div class="days" aria-hidden="true">${names}</div>`
}

/** `all` is every day that is known, the oldest first and today last. Null while it loads. */
export const usageGraph = (all: Sum[] | null, span: Span, now = new Date()) => {
  const days = all?.slice(-span)
  const sum = total(days ?? [])
  const [answers, tokens, cost] = sumParts(sum)
  return `<div class="used"><p><b>${days ? tokens.join(' ') : 'Looking…'}</b><span>${days ? `${answers.join(' ')} · estimated cost ${cost[0]}` : ''}</span></p><div class="seg" role="group" aria-label="Time to show">${spans.map(([n, name]) => `<button id="span-${n}" data-span="${n}" aria-pressed="${n === span}">${name}</button>`).join('')}</div></div><div class="graph">${days && sum.tokens ? plot(days, span, now) : `<p class="no-use">${days ? 'Nothing used in this time.' : ''}</p>`}</div>`
}

/** Shows one day while the mouse is over the graph, or while the arrow keys move along it. */
export const watchGraph = (panel: HTMLElement, daysNow: () => Sum[]) => {
  const aim = (box: HTMLElement, i: number, on: boolean) => {
    const days = daysNow()
    if (!days[i]) return
    const [[x, y], [tokens, rest], input] = [spot(days, i), tellDay(days, i), box.querySelector('input')!]
    box.style.setProperty('--x', String(x))
    box.style.setProperty('--y', String(y))
    box.querySelector('.day-tip b')!.textContent = tokens
    box.querySelector('.day-tip span')!.textContent = rest
    input.value = String(i)
    input.setAttribute('aria-valuetext', `${tokens}, ${rest}`)
    box.parentElement!.classList.toggle('on', on)
  }
  const boxOf = (e: Event) => (e.target instanceof Element ? e.target.closest<HTMLElement>('.graph') : null)?.querySelector<HTMLElement>('.plot') ?? null
  panel.addEventListener('pointermove', (e) => {
    const box = boxOf(e)
    if (!box) return rest()
    const { left, width } = box.getBoundingClientRect()
    const last = daysNow().length - 1
    aim(box, Math.round(Math.min(Math.max((e.clientX - left) / width, 0), 1) * last), true)
  })
  const rest = () => {
    const box = panel.querySelector<HTMLElement>('.graph.on .plot')
    if (box && !box.contains(document.activeElement)) aim(box, daysNow().length - 1, false)
  }
  panel.addEventListener('pointerleave', rest)
  for (const kind of ['input', 'focusin']) panel.addEventListener(kind, (e) => {
    const box = boxOf(e)
    if (box && e.target instanceof HTMLInputElement) aim(box, Number(e.target.value), true)
  })
  panel.addEventListener('focusout', (e) => {
    const box = boxOf(e)
    if (box) aim(box, daysNow().length - 1, false)
  })
}
