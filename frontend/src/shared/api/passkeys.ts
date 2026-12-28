/** Registering a passkey for the signed-in user, right after signing in or on the account page. */
import type { Schemas } from '@/core/api/generated'
import { webApi } from '@/core/api/webRequest'

export type PasskeyResponse = Schemas['PasskeyResponse']

/** Registration options for a new passkey of the signed-in user. */
export function passkeyRegistrationOptions(): Promise<Schemas['PasskeyOptionsResponse']> {
  return webApi.post('/users/me/passkeys/options')
}

/** Stores the passkey the browser created for the registration options' challenge. */
export function registerPasskey(
  challengeToken: string,
  credential: Record<string, unknown>,
  name: string,
): Promise<PasskeyResponse> {
  return webApi.post('/users/me/passkeys', { body: { challenge_token: challengeToken, credential, name } })
}
