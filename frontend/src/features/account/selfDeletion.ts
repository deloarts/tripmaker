/**
 * The rules of deleting the own account, apart from the dialog so they are
 * tested on their own. What happens to the user's trips comes from the
 * backend, computed for this user. Deleting needs a re-authentication
 * (password or passkey) and the typed e-mail address, and the backend refuses
 * the system user and the last admin.
 */
import type { Schemas } from '@/core/api/generated'

export type SelfDeletionImpact = Schemas['SelfDeletionImpact']
export type SelfDeletionRequest = Schemas['SelfDeletionRequest']
export type PasskeyConfirmation = Schemas['PasskeyConfirmation']

export interface SelfDeletionForm {
  password: string
  passkey: PasskeyConfirmation | null
  typed: string
}

export function emptyForm(): SelfDeletionForm {
  return { password: '', passkey: null, typed: '' }
}

export function refused(impact: SelfDeletionImpact): boolean {
  return impact.refused_reason !== null
}

export function reauthenticated(form: SelfDeletionForm): boolean {
  return form.password !== '' || form.passkey !== null
}

/** The delete button works once nothing refuses it, the user re-authenticated and typed the own e-mail address in any case. */
export function canDeleteOwn(impact: SelfDeletionImpact, form: SelfDeletionForm, email: string): boolean {
  return !refused(impact) && reauthenticated(form) && form.typed.trim().toLowerCase() === email.trim().toLowerCase()
}

/** The body of `DELETE /users/me`; a passkey wins over a password typed as well. */
export function deletionBody(form: SelfDeletionForm): SelfDeletionRequest {
  return {
    email: form.typed.trim(),
    password: form.passkey ? null : form.password,
    passkey: form.passkey,
  }
}
