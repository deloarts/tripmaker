/**
 * The languages the app ships, and the only file that names one. Dates,
 * numbers, OpenVue's texts, `<html lang>`, the language picker, the fields for
 * text written per language and the parity check all read this list.
 *
 * To add a language, write `locales/<code>.ts` here and in every feature,
 * write `openvue/<code>.ts`, and add an entry below. The backend needs the same
 * code in its `Language` enum, which the type of `code` checks. The first
 * entry is the fallback for a missing text and for an unknown language.
 */
import { shallowReactive } from 'vue'

import type { Schemas } from '../api/generated'
import enGB from './locales/en-GB.ts'
import type { Messages } from './messages'
import enGBOpenVue from './openvue/en-GB.ts'
import type { OpenVueTexts } from './openvueTexts'

/** A language as the backend stores it. */
export type LocaleCode = Schemas['Language']

/** The core file's shape, from which vue-i18n infers its message schema; the features' keys are looked up by string. */
export type CoreMessages = typeof enGB

export interface LocaleDefinition {
  code: LocaleCode
  /** The BCP 47 tag for Intl and `<html lang>`. */
  tag: string
  /** The language's name in itself, as the picker shows it. */
  name: string
  /** The JavaScript weekday number (Sunday 0) weeks start on until the instance's setting is known. */
  firstDayOfWeek: number
  /** The core messages; the features' modules are found by the code. */
  messages: () => Messages
  openvue: OpenVueTexts
}

export const LOCALES: LocaleDefinition[] = shallowReactive([
  {
    code: 'en-GB',
    tag: 'en-GB',
    name: 'English',
    firstDayOfWeek: 1,
    messages: () => enGB,
    openvue: enGBOpenVue,
  },
])

/** The language used when a text or a language is missing. */
export const FALLBACK_LOCALE: LocaleCode = LOCALES[0]!.code

/** The definition of a language, or the fallback's for one the app does not know. */
export function localeOf(code: string): LocaleDefinition {
  return LOCALES.find((locale) => locale.code === code) ?? LOCALES[0]!
}

export function localeCodes(): LocaleCode[] {
  return LOCALES.map((locale) => locale.code)
}
