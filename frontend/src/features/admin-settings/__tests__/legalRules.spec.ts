import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { registerPseudoLocale } from '@/core/i18n/__tests__/pseudoLocale'
import {
  cleanTexts,
  currentVersion,
  hasChanges,
  missingLocales,
  type LegalVersion,
} from '@/features/admin-settings/legalRules'

function version(n: number, texts: Record<string, string>): LegalVersion {
  return {
    id: `v${n}`,
    kind: 'privacy',
    version: n,
    texts,
    published_at: '2026-11-21T10:00:00Z',
  }
}

describe('currentVersion', () => {
  it('is the highest version number, whatever the order', () => {
    expect(currentVersion([version(1, {}), version(3, {}), version(2, {})])?.version).toBe(3)
    expect(currentVersion([])).toBeNull()
  })
})

describe('publishing', () => {
  let unregister: () => void
  beforeEach(() => {
    unregister = registerPseudoLocale()
  })
  afterEach(() => unregister())

  it('sends only locales with text, trimmed', () => {
    expect(cleanTexts({ 'en-XA': '  Hallo \n', 'en-GB': '   ' })).toEqual({ 'en-XA': 'Hallo' })
    expect(missingLocales({ 'en-XA': 'Hallo', 'en-GB': '' })).toEqual(['en-GB'])
  })

  it('needs a text and a difference to the current version', () => {
    const current = version(2, { 'en-XA': 'Hallo', 'en-GB': 'Hello' })
    expect(hasChanges({ 'en-XA': '', 'en-GB': '' }, null)).toBe(false)
    expect(hasChanges({ 'en-XA': 'Hallo' }, null)).toBe(true)
    expect(hasChanges({ 'en-XA': 'Hallo ', 'en-GB': 'Hello' }, current)).toBe(false)
    expect(hasChanges({ 'en-XA': 'Hallo', 'en-GB': '' }, current)).toBe(true)
  })
})
