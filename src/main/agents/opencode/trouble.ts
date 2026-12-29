import { ProviderTrouble } from '../provider'

export interface Wrong { type?: string; message?: string; status?: number }

export function troubleOf({ type = '', message = '', status }: Wrong, paid: boolean): ProviderTrouble {
  if (type === 'provider.transport' || type === 'provider.connect' || /ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ENETUNREACH|unable to connect|fetch failed/i.test(message)) {
    return new ProviderTrouble('offline', 'No internet connection. Your message is saved, so you can try again later.')
  }
  if (type.startsWith('compaction.')) return new ProviderTrouble('other', 'This conversation got too long and could not be summed up. Try again, or choose another model.')
  switch (type) {
    case 'provider.auth':
      return paid ? new ProviderTrouble('signin', 'OpenCode did not accept the API key. Check it in App Settings.') : new ProviderTrouble('model', 'This model is not free any more. Choose another one in App Settings.')
    case 'provider.free-limit':
      return new ProviderTrouble('limit', 'The free models of OpenCode are used up for now. Try again later or choose another model.')
    case 'provider.go-limit': case 'provider.go-access': case 'provider.go-active':
      return new ProviderTrouble('limit', 'Your OpenCode Go plan cannot be used right now. Open your account at opencode.ai to see it.')
    case 'provider.quota': case 'provider.budget-limit': case 'provider.model-budget-limit':
      return new ProviderTrouble('billing', 'Your OpenCode account has no credit left, or reached its own limit. Open your account at opencode.ai to see it.')
    case 'provider.rate-limit': case 'provider.internal': case 'provider.timeout':
      return new ProviderTrouble('busy', 'OpenCode is busy. Try again in a minute.')
    case 'provider.content-filter':
      return new ProviderTrouble('refused', 'The model did not want to answer this. Try to ask it in another way.')
    case 'provider.no-route': case 'provider.unsupported-operation':
      return new ProviderTrouble('model', 'This model cannot be used right now. Choose another one in App Settings.')
  }
  if (status === 401) return troubleOf({ type: 'provider.auth' }, paid)
  if (status === 402) return troubleOf({ type: 'provider.quota' }, paid)
  if (status === 404) return troubleOf({ type: 'provider.no-route' }, paid)
  if (status === 429 || (status ?? 0) >= 500) return troubleOf({ type: 'provider.internal' }, paid)
  return new ProviderTrouble('other', 'OpenCode could not answer this time. Please try again.')
}
