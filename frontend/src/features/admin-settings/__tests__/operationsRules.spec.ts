import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { registerPseudoLocale } from '@/core/i18n/__tests__/pseudoLocale'
import {
  cleanMessages,
  keepsForever,
  maintenanceChange,
  maintenanceMessageMissing,
} from '@/features/admin-settings/operationsRules'

let unregister: () => void
beforeEach(() => {
  unregister = registerPseudoLocale()
})
afterEach(() => unregister())

const off = { enabled: false, messages: { 'en-XA': 'Wartung', 'en-GB': 'Maintenance' } }

describe('maintenanceChange', () => {
  it('tells switching on and off apart from a new message', () => {
    expect(maintenanceChange(off, { ...off, enabled: true })).toBe('on')
    expect(maintenanceChange({ ...off, enabled: true }, off)).toBe('off')
    expect(maintenanceChange(off, { ...off, messages: { 'en-XA': 'Neu' } })).toBe('message')
  })

  it('sees no change in whitespace alone', () => {
    expect(maintenanceChange(off, { ...off, messages: { 'en-XA': ' Wartung ', 'en-GB': 'Maintenance' } })).toBeNull()
  })
})

describe('maintenance messages', () => {
  it('warns about an active mode without any message', () => {
    expect(maintenanceMessageMissing({ enabled: true, messages: { 'en-XA': ' ' } })).toBe(true)
    expect(maintenanceMessageMissing({ enabled: true, messages: { 'en-GB': 'Back soon' } })).toBe(false)
    expect(maintenanceMessageMissing({ enabled: false, messages: {} })).toBe(false)
  })

  it('stores only the locales with text', () => {
    expect(cleanMessages({ 'en-XA': ' Gleich zurück ', 'en-GB': '' })).toEqual({ 'en-XA': 'Gleich zurück' })
  })
})

describe('keepsForever', () => {
  it('reads 0 days as forever', () => {
    expect(keepsForever(0)).toBe(true)
    expect(keepsForever(30)).toBe(false)
  })
})
