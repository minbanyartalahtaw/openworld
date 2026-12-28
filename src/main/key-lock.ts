import { safeStorage } from 'electron'
import type { Lock } from './store/keys'

/** Locks API keys with the system's own key store. */
export const keyLock: Lock = {
  // Without a key store, Linux would "lock" with a password everybody knows. Then keys are not written down.
  safe: async () => (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text') && await safeStorage.isAsyncEncryptionAvailable(),
  close: async (secret) => (await safeStorage.encryptStringAsync(secret)).toString('base64'),
  open: async (locked) => (await safeStorage.decryptStringAsync(Buffer.from(locked, 'base64'))).result
}
