export type UpdateStep = 'off' | 'none' | 'checking' | 'found' | 'loading' | 'installing' | 'ready'

export interface Update {
  step: UpdateStep
  version: string
  part: number
  password: boolean
  problem: string
}

export const noUpdate: Update = { step: 'off', version: '', part: 0, password: false, problem: '' }
