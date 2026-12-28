import { localeOf } from '@/core/i18n/locales'

import { formatDateParts, formatTimeParts } from './displayFormats'

/** The BCP 47 tag of a UI language, for Intl. */
export function localeTag(code: string): string {
  return localeOf(code).tag
}

/**
 * A date and time in the instance's date and time format, or a dash for
 * none. The format is the admin's choice, not the
 * language's.
 */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '-'
  const date = new Date(value)
  return `${formatDateParts(date)} ${formatTimeParts(date)}`
}

/** A date in the instance's date format, or a dash for none. */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '-'
  return formatDateParts(typeof value === 'string' ? new Date(value) : value)
}
