/** The voluntary consents of the signed-in user, given on the account page or while connecting an app. */
import type { Schemas } from '@/core/api/generated'
import { webApi } from '@/core/api/webRequest'

export type Consent = Schemas['ConsentResponse']
export type ConsentKind = 'ai_agents'

export function listConsents(): Promise<Consent[]> {
  return webApi.get('/users/me/consents')
}

export function grantConsent(kind: ConsentKind): Promise<Consent[]> {
  return webApi.put('/users/me/consents/{kind}', { path: { kind } })
}

/** Withdraws a consent; the backend deletes or revokes what depended on it. */
export function withdrawConsent(kind: ConsentKind): Promise<Consent[]> {
  return webApi.delete('/users/me/consents/{kind}', { path: { kind } })
}
