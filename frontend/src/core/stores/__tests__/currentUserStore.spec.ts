import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { offlineUser } from '@/core/stores/offlineUser'
import { useCurrentUserStore } from '@/core/stores/currentUserStore'
import type { CurrentUserResponse } from '@/core/types/user'

function user(overrides: Partial<CurrentUserResponse> = {}): CurrentUserResponse {
  return {
    id: '00000000-0000-0000-0000-000000000001',
    full_name: 'Alex',
    nickname: null,
    show_nickname: false,
    display_name: 'Alex',
    email: 'alex@example.com',
    is_active: true,
    is_systemuser: false,
    permissions: [],
    effective_permissions: ['read:settings'],
    group_ids: [],
    language: 'en-GB',
    totp_enabled: false,
    totp_mandatory: false,
    created: '2026-11-21T00:00:00Z',
    last_logged_in: null,
    theme_preset: 'Aura',
    theme_surface: 'neutral',
    theme_primary: 'road',
    theme_dark_mode: false,
    map_source_id: null,
    reminders_by_mail: false,
    privacy_acknowledgement_pending: false,
    ...overrides,
  }
}

describe('currentUserStore', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('checks effective permissions', () => {
    const store = useCurrentUserStore()
    store.user = user()
    expect(store.hasPermission('read:settings')).toBe(true)
    expect(store.hasPermission('write:users')).toBe(false)
  })

  it('lets the system user do everything', () => {
    const store = useCurrentUserStore()
    store.user = user({ is_systemuser: true, effective_permissions: [] })
    expect(store.hasPermission('write:settings')).toBe(true)
  })

  it('knows when the settings wait for two-factor authentication', () => {
    const store = useCurrentUserStore()
    store.user = user({ effective_permissions: ['read:settings'], totp_enabled: false })
    expect(store.settingsNeedTotp).toBe(true)
    store.user = user({ effective_permissions: ['read:settings'], totp_enabled: true })
    expect(store.settingsNeedTotp).toBe(false)
    store.user = user({ effective_permissions: ['write:trips'], totp_enabled: false })
    expect(store.settingsNeedTotp).toBe(false)
    store.user = user({ is_systemuser: true, effective_permissions: [], totp_enabled: false })
    expect(store.settingsNeedTotp).toBe(false)
  })

  it('marks a session that ended while signed in as expired', () => {
    const store = useCurrentUserStore()
    store.user = user()
    store.sessionExpired()
    expect(store.expired).toBe(true)
    expect(store.isSignedIn).toBe(false)
  })

  it('keeps the offline profile when a session runs out and drops it when it was ended', () => {
    const store = useCurrentUserStore()
    store.apply(user())
    offlineUser.remember()
    store.sessionExpired()
    expect(offlineUser.read()?.full_name).toBe('Alex')
    store.sessionEnded()
    expect(offlineUser.read()).toBeNull()
    expect(store.isSignedIn).toBe(false)
  })

  it('brings the privacy statement back after a refused request', () => {
    const store = useCurrentUserStore()
    store.requirePrivacyAcknowledgement()
    expect(store.user).toBeNull()
    store.user = user()
    store.requirePrivacyAcknowledgement()
    expect(store.user?.privacy_acknowledgement_pending).toBe(true)
  })
})
