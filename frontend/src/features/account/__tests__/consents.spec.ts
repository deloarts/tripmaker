import { describe, expect, it } from 'vitest'

import type { PersonalToken } from '@/features/account/api/account'
import type { Consent } from '@/shared/api/consents'
import {
  agentTokens,
  canCreateAgentToken,
  consentOf,
  otherTokens,
  withdrawWarning,
} from '@/features/account/consents'

const token = (id: string, permissions: string[]) => ({ id, permissions }) as PersonalToken
const granted: Consent = { kind: 'ai_agents', granted: true, granted_at: '2026-11-21T10:00:00Z' }

describe('consents', () => {
  it('treats a consent the list lacks as not given', () => {
    expect(consentOf([granted], 'ai_agents').granted).toBe(true)
    expect(consentOf([], 'ai_agents')).toEqual({ kind: 'ai_agents', granted: false, granted_at: null })
  })

  it('puts tokens with use:mcp on the agents tab and the rest on the tokens tab', () => {
    const tokens = [token('a', ['use:mcp', 'write:trips']), token('b', ['write:trips'])]
    expect(agentTokens(tokens).map((t) => t.id)).toEqual(['a'])
    expect(otherTokens(tokens).map((t) => t.id)).toEqual(['b'])
  })

  it('creates agent tokens only with the consent and the token permission', () => {
    expect(canCreateAgentToken(granted, true)).toBe(true)
    expect(canCreateAgentToken(granted, false)).toBe(false)
    expect(canCreateAgentToken({ ...granted, granted: false }, true)).toBe(false)
  })

  it('warns about what withdrawing revokes', () => {
    expect(withdrawWarning(3)).toEqual({ key: 'consents.agents.withdrawImpact', count: 3 })
    expect(withdrawWarning(0)).toEqual({ key: 'consents.agents.withdrawPlain', count: 0 })
  })
})
