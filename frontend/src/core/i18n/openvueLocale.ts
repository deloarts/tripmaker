/**
 * Carries the active locale and the instance's display formats over to
 * OpenVue. Its components show or announce texts of their own (empty lists,
 * result counts, dialog close buttons) and only know English, so every locale
 * brings a set in `openvue/<code>.ts`, which the registry (`locales.ts`)
 * names. `main.ts` applies both functions whenever their source changes.
 */
import { localeOf } from '@/core/i18n/locales'
import { displayFormats, firstWeekday } from '@/core/utils/displayFormats'

interface OpenVueConfig {
  locale?: object
}

/** Merges the texts of a locale into OpenVue's live locale, keeping what
 * the texts do not name (date format, week start, filter labels). */
export function applyOpenVueLocale(config: OpenVueConfig, code: string): void {
  const { openvue } = localeOf(code)
  const current = (config.locale ?? {}) as { aria?: Record<string, string> }
  config.locale = { ...current, ...openvue, aria: { ...current.aria, ...openvue.aria } }
}

/** Gives the date pickers the instance's date format and week start. OpenVue
 * writes a four-digit year as `yy`. */
export function applyOpenVueFormats(config: OpenVueConfig): void {
  config.locale = {
    ...config.locale,
    dateFormat: displayFormats().date_format.replace('yyyy', 'yy'),
    firstDayOfWeek: firstWeekday(),
  }
}
