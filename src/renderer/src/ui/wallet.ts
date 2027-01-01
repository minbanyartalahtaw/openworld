import { burnRules } from '../../../shared/shop'
import { purse } from '../state/purse'
import { pic, why } from './html'

export const showWallet = (panel: HTMLElement) =>
  panel.querySelector('header [data-close]')!.insertAdjacentHTML('beforebegin', `<div class="purse">${pic('flame')}<b>${purse.burn} Burn</b>${why('burn', 'How to get Burn', `Just talk to your agents. The more you talk, the more Burn you earn. Each finished answer brings ${burnRules.answer}.`)}</div>`)
export const countWallet = (panel: HTMLElement) => { panel.querySelector('.purse b')!.textContent = `${purse.burn} Burn` }
