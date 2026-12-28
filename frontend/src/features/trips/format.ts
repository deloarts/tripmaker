/** How the trip pages write numbers, dates and times: Intl for the language, the instance's formats for dates. */
import { activeLocale, i18n } from '@/core/i18n'
import type { Item, PublicItem } from '@/features/trips/types'
import { isoDate, parseIsoDate } from '@/core/utils/calendarDates'
import { formatDateParts, formatTimeParts } from '@/core/utils/displayFormats'

const METRES: Record<'km' | 'mi', number> = { km: 1000, mi: 1609.344 }

export function formatDistance(metres: number | null, unit: 'km' | 'mi'): string {
  if (metres === null) return '-'
  const value = metres / METRES[unit]
  return new Intl.NumberFormat(activeLocale.value.tag, {
    style: 'unit',
    unit: unit === 'km' ? 'kilometer' : 'mile',
    maximumFractionDigits: value < 10 ? 1 : 0,
  }).format(value)
}

export const toUnit = (metres: number, unit: 'km' | 'mi') => metres / METRES[unit]
export const fromUnit = (value: number, unit: 'km' | 'mi') => Math.round(value * METRES[unit])

export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = Math.round(minutes % 60)
  const { t } = i18n.global
  if (!hours) return t('trips.duration.minutes', { m: rest })
  return rest ? t('trips.duration.both', { h: hours, m: rest }) : t('trips.duration.hours', { h: hours })
}

export const formatDuration = (seconds: number | null): string =>
  seconds === null ? '' : formatMinutes(Math.round(seconds / 60))

/** An amount in its currency. A code Intl does not know is written behind the number. */
export function formatMoney(amount: string | number, currency: string): string {
  try {
    return new Intl.NumberFormat(activeLocale.value.tag, { style: 'currency', currency }).format(Number(amount))
  } catch {
    return `${Number(amount).toFixed(2)} ${currency}`
  }
}

/** A plain date such as 2027-06-01, in the instance's format. */
export const formatDay = (day: string | null): string => (day ? formatDateParts(parseIsoDate(day)) : '-')

/** The day with its weekday in front. */
export function formatWeekday(day: string): string {
  const weekday = new Intl.DateTimeFormat(activeLocale.value.tag, { weekday: 'short' }).format(parseIsoDate(day))
  return `${weekday} ${formatDay(day)}`
}

/** A wall time such as 15:00:00, in the instance's format. */
export function formatClock(time: string | null | undefined): string {
  if (!time) return ''
  const [hours, minutes] = time.split(':').map(Number)
  return formatTimeParts(new Date(2000, 0, 1, hours, minutes))
}

/** A local date and time without a zone, such as a cancellation deadline. */
export function formatLocal(value: string | null): string {
  if (!value) return ''
  const [day = '', time] = value.split('T')
  return `${formatDay(day)} ${formatClock(time)}`
}

export function formatSpan(first: string | null, last: string | null): string {
  if (!first) return i18n.global.t('trips.noDates')
  return last && last !== first ? `${formatDay(first)} - ${formatDay(last)}` : formatDay(first)
}

export function countryName(code: string): string {
  try {
    return new Intl.DisplayNames([activeLocale.value.tag], { type: 'region' }).of(code.toUpperCase()) ?? code
  } catch {
    return code
  }
}

/** Whole days from today to a date; negative once it has passed. */
export function daysUntil(day: string, today = isoDate(new Date())): number {
  return Math.round((parseIsoDate(day).getTime() - parseIsoDate(today).getTime()) / 86_400_000)
}

/** The short name of a zone on a day, such as GMT+2, to tell apart times in different zones. */
export function zoneLabel(zone: string, day: string | null): string {
  if (!zone) return ''
  try {
    const parts = new Intl.DateTimeFormat(activeLocale.value.tag, { timeZone: zone, timeZoneName: 'short' })
      .formatToParts(day ? parseIsoDate(day) : new Date())
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? zone
  } catch {
    return zone
  }
}

/** Every currency the browser knows by name, for the currency picker. */
export function currencies(): { code: string; name: string }[] {
  const names = new Intl.DisplayNames([activeLocale.value.tag], { type: 'currency' })
  return Intl.supportedValuesOf('currency').map((code) => ({ code, name: `${code} | ${names.of(code) ?? code}` }))
}

type Titled = Pick<Item | PublicItem, 'kind' | 'subtype' | 'title' | 'start_date' | 'end_date'>

/** What an item is called. A rental goes by what it is; who rents it out stands in its details. */
export function itemTitle(item: Pick<Titled, 'kind' | 'title'> & { subtype?: string }): string {
  if (item.kind !== 'rental') return item.title
  const own = `trips.item.rentals.${item.subtype}`
  return i18n.global.te(own) ? i18n.global.t(own) : i18n.global.t('trips.item.kinds.rental')
}

/** The title within a day, with what happens on it: a check-in, a return or an arrival. */
export function momentTitle(item: Titled, end: boolean): string {
  const lasts = !!item.end_date && item.end_date !== item.start_date
  const own = `trips.item.endLabels.${item.kind}.${end ? 'end' : 'start'}`
  if ((!lasts && item.kind !== 'stay') || (!end && !i18n.global.te(own))) return itemTitle(item)
  const moment = i18n.global.te(own) ? i18n.global.t(own) : i18n.global.t('trips.item.ends')
  return i18n.global.t('trips.item.moment', { title: itemTitle(item), moment })
}

/** What a new trip starts with; both can be changed in its form. */
export const DEFAULT_CURRENCY = 'EUR'
export const DEFAULT_UNIT = 'km' as const

/** Stands in for a missing day when sorting, so what has no day comes last. */
export const NO_DAY = '9999-12-31'
