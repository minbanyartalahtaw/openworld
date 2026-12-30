import { linked } from '../state/mind'
import { residents } from '../state/town'
import { bare, button, face, none, pic, safe } from './html'
import type { Shell } from './shell'

const many = 8

export const makeManual = ({ panel, open }: Shell) => {
  let word = ''
  const rows = () => residents.filter((r) => r.name.toLowerCase().includes(word.trim().toLowerCase())).sort((a, b) => a.slot - b.slot)
    .map((r) => `<li style="--team:${r.color}"><button data-talk="${r.id}" aria-label="Ask ${safe(r.name)}">${face(r)}<b>${safe(r.name)}</b></button></li>`).join('') || none('No agent with that name.')
  const missing = (off: boolean) => {
    const steps = [...(off ? ['Press <b>Connect an AI</b> and choose one.'] : []), 'Press <b>Create New Agent</b>.', 'Give it a name and write what it should do.', 'Ask it anything about this app.']
    return `<div class="bare">${pic('agent')}<h3>You need at least 1 agent</h3><p>Your agent answers your questions about this app.</p><ol class="steps">${steps.map((step) => `<li><span>${step}</span></li>`).join('')}</ol><div class="ask">${off ? button('Connect an AI', 'main', 'data-open="connect"') : button('Create New Agent', 'main', 'data-shape=""', 'agent')}</div></div>`
  }
  const show = () => {
    const off = linked() === 'no'
    word = ''
    open('manual', 'Manual', pic('book'), !residents.length ? missing(off)
      : off ? bare(pic('chat'), 'No AI is connected', 'Your agents need an AI before they can answer.', button('Connect an AI', 'main', 'data-open="connect"'))
        : `<div class="whom"><h3>Ask any of your agents for help with the app</h3><p>They all understand the world.</p></div>${residents.length > many ? '<input class="field" id="search" aria-label="Search agents" placeholder="Search agents">' : ''}<ul class="places tall profiles">${rows()}</ul>`)
  }
  const search = (text: string) => {
    word = text
    panel.querySelector('.places')!.innerHTML = rows()
  }
  return { show, search }
}
