import type { Resident } from '../state/town'
import { switchRow, topic, why } from './html'

const more = why('browser', 'Its own browser', 'It has its own sign-ins and never uses your Chrome, Firefox, Brave, Edge or Safari. What it reads there goes to your AI service.')
/** The browser in the settings of an agent. */
export const browserFields = (agent: Resident) => `${topic('Browser', more)}<ul class="set surf">${switchRow('Use a browser', agent.browser, 'data-surf')}</ul>`
