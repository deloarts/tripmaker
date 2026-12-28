/** Durations with their units as the active language writes them. */
import { activeLocale } from '@/core/i18n'

type TimeUnit = 'day' | 'hour' | 'minute' | 'millisecond'

function amount(value: number, unit: TimeUnit): string {
  return new Intl.NumberFormat(activeLocale.value.tag, { style: 'unit', unit, maximumFractionDigits: 0 }).format(value)
}

/** How long a request took, such as "12 ms". */
export const formatMilliseconds = (value: number): string => amount(value, 'millisecond')

/** The two largest parts of a duration, such as "3 days 4 hrs" or "7 mins". */
export function formatElapsed(minutes: number): string {
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const rest = Math.floor(minutes % 60)
  if (days) return `${amount(days, 'day')} ${amount(hours, 'hour')}`
  if (hours) return `${amount(hours, 'hour')} ${amount(rest, 'minute')}`
  return amount(rest, 'minute')
}
