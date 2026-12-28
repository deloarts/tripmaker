/**
 * The rules around the voluntary consent to AI agents. It is needed before an
 * agent token exists, and withdrawing it revokes every agent token.
 * An agent token is a personal access token that carries `use:mcp`; it lives
 * on the AI agents tab, every other token on the tokens tab.
 */
import type { PersonalToken } from '@/features/account/api/account'
import type { Consent, ConsentKind } from '@/shared/api/consents'

export const AGENT_PERMISSION = 'use:mcp'

/** The longest lifetime the AI agents tab offers, matching the instance default cap. */
export const AGENT_TOKEN_DAYS = 30

export function consentOf(consents: Consent[], kind: ConsentKind): Consent {
  return consents.find((c) => c.kind === kind) ?? { kind, granted: false, granted_at: null }
}

export function isAgentToken(token: PersonalToken): boolean {
  return token.permissions.includes(AGENT_PERMISSION)
}

export function agentTokens(tokens: PersonalToken[]): PersonalToken[] {
  return tokens.filter(isAgentToken)
}

export function otherTokens(tokens: PersonalToken[]): PersonalToken[] {
  return tokens.filter((t) => !isAgentToken(t))
}

/** A new agent token needs the consent and the right to create tokens at all. */
export function canCreateAgentToken(consent: Consent, canWriteTokens: boolean): boolean {
  return consent.granted && canWriteTokens
}

export interface WithdrawWarning {
  key: string
  count: number
}

/**
 * What the confirmation says before the consent is withdrawn, given how many
 * agent tokens and connected apps are revoked with it. With nothing depending
 * on it, the plain message is enough.
 */
export function withdrawWarning(dependants: number): WithdrawWarning {
  return { key: `consents.agents.withdraw${dependants > 0 ? 'Impact' : 'Plain'}`, count: dependants }
}
