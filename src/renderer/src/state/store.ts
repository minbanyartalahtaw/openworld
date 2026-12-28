import type { TownSnapshot } from '../../../shared/town'

/** Where the town is kept between runs. Phase 3 adds one that saves to disk. */
export interface TownStore {
  load(): Promise<TownSnapshot | null>
  save(snapshot: TownSnapshot): Promise<void>
}

const shelf = 'open-world-town'

/** Keeps the town in the window's localStorage. `save` finishes before it first waits, so it is safe on close. */
export const localTownStore: TownStore = {
  load: async () => {
    try {
      return await Promise.resolve(JSON.parse(localStorage.getItem(shelf) ?? 'null') as TownSnapshot | null)
    } catch {
      return null
    }
  },
  save: async (snapshot) => {
    localStorage.setItem(shelf, JSON.stringify(snapshot))
    return Promise.resolve()
  }
}
