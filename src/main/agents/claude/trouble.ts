import type { SDKAssistantMessageError } from '@anthropic-ai/claude-agent-sdk'
import { ProviderTrouble } from '../provider'

const clock = (seconds: number): string => new Date(seconds * 1000).toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' })

/** Claude's own error, in words that say what to do. `resets` is when a used-up plan opens again, in seconds. */
export function troubleOf(error: SDKAssistantMessageError | 'offline', said: string, resets?: number): ProviderTrouble {
  if (error === 'offline' || /connection (refused|error|reset|closed)|unable to connect|ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ENETUNREACH|fetch failed/i.test(said)) {
    return new ProviderTrouble('offline', 'No internet connection. Your message is saved, so you can try again later.')
  }
  switch (error) {
    case 'authentication_failed': case 'oauth_org_not_allowed': case 'cloud_credential_error':
      return new ProviderTrouble('signin', /api key/i.test(said)
        ? 'Claude did not accept the API key. Check it in App Settings.'
        : 'Sign in to Claude Code first: open a terminal, type claude, and then /login. You can also paste an API key in App Settings.')
    case 'account_on_hold': case 'verification_required': case 'billing_error':
      return new ProviderTrouble('billing', 'There is a problem with your Claude account or its payment. Open your account at Anthropic to see it.')
    case 'rate_limit':
      return resets ? new ProviderTrouble('limit', `Your Claude plan is used up for now. It opens again on ${clock(resets)}.`) : new ProviderTrouble('busy', 'Claude is busy. Try again in a minute.')
    case 'overloaded': case 'server_error':
      return new ProviderTrouble('busy', 'Claude is busy. Try again in a minute.')
    case 'model_not_found':
      return new ProviderTrouble('model', 'Your account cannot use this model. Choose another one in App Settings.')
    default:
      if (/not logged in|\/login/i.test(said)) return troubleOf('authentication_failed', said)
      if (/limit reached|usage limit/i.test(said)) return troubleOf('rate_limit', said, resets)
      return new ProviderTrouble('other', 'Claude could not answer this time. Please try again.')
  }
}
