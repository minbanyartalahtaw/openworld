import { isSamePage } from '../app-url'

export interface Wish { permission: string; page: string; main: boolean; kinds: readonly string[] }

export const mayListen = (listening: boolean, appUrl: string, { permission, page, main, kinds }: Wish): boolean =>
  listening && permission === 'media' && main && kinds.length === 1 && kinds[0] === 'audio' && isSamePage(page, appUrl)
