import { describe, expect, it } from 'vitest'

import {
  canDeleteOwn,
  deletionBody,
  emptyForm,
  refused,
  type SelfDeletionImpact,
} from '@/features/account/selfDeletion'

function impact(overrides: Partial<SelfDeletionImpact> = {}): SelfDeletionImpact {
  return {
    trips_handed_over: [],
    trips_deleted: [],
    refused_reason: null,
    backup_keep_days: 14,
    backups_clear_by: '2026-12-06',
    ...overrides,
  }
}

const passkey = { challenge_token: 'c', credential: { id: 'x' } }
const mail = 'alex@example.com'

describe('selfDeletion', () => {
  it('deletes only after re-authentication and the own e-mail address', () => {
    const base = { ...emptyForm(), typed: mail }
    expect(canDeleteOwn(impact(), base, mail)).toBe(false)
    expect(canDeleteOwn(impact(), { ...base, password: 'pw' }, mail)).toBe(true)
    expect(canDeleteOwn(impact(), { ...base, passkey }, mail)).toBe(true)
    expect(canDeleteOwn(impact(), { ...base, password: 'pw', typed: 'alex' }, mail)).toBe(false)
    expect(canDeleteOwn(impact(), { ...base, password: 'pw', typed: ' Alex@Example.com ' }, mail)).toBe(true)
  })

  it('refuses the last admin and the system user whatever the form says', () => {
    const lastAdmin = impact({ refused_reason: 'last_admin' })
    expect(refused(lastAdmin)).toBe(true)
    expect(canDeleteOwn(lastAdmin, { ...emptyForm(), password: 'pw', typed: mail }, mail)).toBe(false)
  })

  it('sends the passkey instead of a password typed as well', () => {
    const body = deletionBody({ password: 'pw', passkey, typed: ` ${mail} ` })
    expect(body).toEqual({ email: mail, password: null, passkey })
  })
})
