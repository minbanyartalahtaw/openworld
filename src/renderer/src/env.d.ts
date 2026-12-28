import type { OpenWorldApi } from '../../shared/ipc'

declare global {
  interface Window {
    openworld: OpenWorldApi
  }
}
