/**
 * The instance's display defaults from the public info: how dates and times
 * are written and which day a week starts on. The public info store sets
 * them once it has loaded; until then they are the usual European ones.
 */
import { ref } from 'vue'

import type { Schemas } from '@/core/api/generated'
import { activeLocale } from '@/core/i18n'

export type DateFormat = Schemas['DateFormat']
export type TimeFormat = Schemas['TimeFormat']
export type Weekday = Schemas['Weekday']

export interface DisplayFormats {
  date_format: DateFormat
  time_format: TimeFormat
  /** Null until the instance's setting is known; the active language's own week start then applies. */
  first_day_of_week: Weekday | null
}

export const DEFAULT_FORMATS: DisplayFormats = {
  date_format: 'dd.mm.yyyy',
  time_format: '24h',
  first_day_of_week: null,
}

const current = ref<DisplayFormats>({ ...DEFAULT_FORMATS })

export function setDisplayFormats(formats: Partial<DisplayFormats>): void {
  current.value = { ...current.value, ...formats }
}

export function displayFormats(): DisplayFormats {
  return current.value
}

/** The JavaScript weekday number (Sunday 0) a week starts on. */
export function firstWeekday(): number {
  const day = current.value.first_day_of_week
  return day ? { sunday: 0, monday: 1, saturday: 6 }[day] : activeLocale.value.firstDayOfWeek
}

const pad = (n: number) => String(n).padStart(2, '0')

/** A date in the instance's date format. */
export function formatDateParts(date: Date, format: DateFormat = current.value.date_format): string {
  const d = pad(date.getDate())
  const m = pad(date.getMonth() + 1)
  const y = String(date.getFullYear())
  switch (format) {
    case 'dd/mm/yyyy':
      return `${d}/${m}/${y}`
    case 'yyyy-mm-dd':
      return `${y}-${m}-${d}`
    case 'mm/dd/yyyy':
      return `${m}/${d}/${y}`
    default:
      return `${d}.${m}.${y}`
  }
}

/** The half of the day a time is in, such as am or pm, as the active language writes it. */
function dayPeriod(date: Date): string {
  const parts = new Intl.DateTimeFormat(activeLocale.value.tag, { hour: 'numeric', hour12: true }).formatToParts(date)
  return parts.find((part) => part.type === 'dayPeriod')?.value ?? ''
}

/** A time of day in the instance's time format. */
export function formatTimeParts(date: Date, format: TimeFormat = current.value.time_format): string {
  const minutes = pad(date.getMinutes())
  if (format === '12h') {
    const hours = date.getHours() % 12 || 12
    return `${hours}:${minutes} ${dayPeriod(date)}`
  }
  return `${pad(date.getHours())}:${minutes}`
}
