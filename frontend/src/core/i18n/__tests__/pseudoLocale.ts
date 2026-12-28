import { registerLocale } from '@/core/i18n'
import enGB from '@/core/i18n/locales/en-GB'
import type { LocaleCode } from '@/core/i18n/locales'

/** The code of the language that exists only in specs. */
export const PSEUDO = 'en-XA' as LocaleCode

/** Registers a second language, as a release that adds one would, and returns its removal. */
export function registerPseudoLocale(): () => void {
  return registerLocale({
    code: PSEUDO,
    // German formats, so a date or a number tells it apart from English.
    tag: 'de-DE',
    name: 'Pseudo',
    firstDayOfWeek: 6,
    messages: () => ({ ...enGB, common: { ...enGB.common, save: '[Save]' } }),
    openvue: { emptyMessage: '[Empty]', aria: { close: '[Close]' } },
  })
}
