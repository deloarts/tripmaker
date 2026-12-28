import { computed, watch } from 'vue'
import { createI18n } from 'vue-i18n'

import { DEFAULT_INSTANCE_NAME } from '@/core/config/instance'

import { FALLBACK_LOCALE, LOCALES, localeOf, type CoreMessages, type LocaleCode, type LocaleDefinition } from './locales'
import { fileNameOf, featureOf, mergeMessages, type Messages } from './messages'

// Every feature's locale modules, loaded with the bundle so no string ever
// arrives after its page has rendered.
const featureModules = import.meta.glob<Messages>('../../features/*/locales/*.ts', {
  eager: true,
  import: 'default',
})

let instanceName = DEFAULT_INSTANCE_NAME

function assemble(locale: LocaleDefinition): Messages {
  const byFeature = Object.fromEntries(
    Object.entries(featureModules)
      .filter(([path]) => fileNameOf(path) === locale.code)
      .map(([path, module]) => [featureOf(path), module]),
  )
  const { messages, collisions } = mergeMessages(locale.messages(), byFeature)
  // npm run check:i18n fails on a collision; this only makes it visible
  // while developing.
  if (collisions.length && import.meta.env.DEV) {
    console.warn(`i18n namespaces defined twice: ${collisions.join(', ')}`)
  }
  return { ...messages, ...instanceMessages() }
}

// A text names the instance through a linked message, @:{'app.name'}, so no
// locale file spells a name out. It is a function because a name typed by an
// administrator may hold characters of the message syntax.
function instanceMessages(): Messages {
  const name = instanceName
  return { app: { name: () => name } }
}

export const i18n = createI18n({
  legacy: false,
  locale: FALLBACK_LOCALE,
  fallbackLocale: FALLBACK_LOCALE,
  messages: Object.fromEntries(LOCALES.map((locale) => [locale.code, assemble(locale)])) as Record<string, CoreMessages>,
})

/** Switches the UI language; one the app does not ship becomes the fallback. */
export function setLocale(code: string): void {
  i18n.global.locale.value = localeOf(code).code
}

/** The registry's entry for the active UI language. */
export const activeLocale = computed(() => localeOf(i18n.global.locale.value))

/** Puts the instance's own name into every text that mentions the app. */
export function setInstanceName(name: string): void {
  instanceName = name
  for (const { code } of LOCALES) i18n.global.mergeLocaleMessage(code, instanceMessages())
}

/** Adds a language while the app runs, as a spec does with a pseudo-locale. Returns its removal. */
export function registerLocale(locale: LocaleDefinition): () => void {
  LOCALES.push(locale)
  i18n.global.setLocaleMessage(locale.code, assemble(locale) as never)
  return () => {
    const at = LOCALES.indexOf(locale)
    if (at >= 0) LOCALES.splice(at, 1)
    setLocale(FALLBACK_LOCALE)
  }
}

export type { LocaleCode }

// Keeps <html lang> aligned with the active UI language; screen readers and
// the browser's spellcheck and translation prompts key off this attribute.
watch(
  activeLocale,
  ({ tag }) => {
    document.documentElement.lang = tag
  },
  { immediate: true },
)
