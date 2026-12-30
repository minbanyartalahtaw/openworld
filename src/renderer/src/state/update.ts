import { type Update, noUpdate } from '../../../shared/update'
import { api } from './store'

export const update: Update = { ...noUpdate }
export const startUpdate = async (heard: () => void) => {
  const take = (now: Update) => {
    Object.assign(update, now)
    heard()
  }
  api().on('update:changed', take)
  take(await api().update.load())
}
