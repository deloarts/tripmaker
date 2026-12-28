/** Byte counts and durations for the admin readings. */
import { formatElapsed } from '@/core/utils/units'

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB']

export function formatBytes(bytes: number | null | undefined, locale: string): string {
  if (bytes === null || bytes === undefined) return '-'
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024
    unit++
  }
  const digits = unit === 0 || value >= 100 ? 0 : 1
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value)} ${UNITS[unit]}`
}

/** The time since `since`, measured at `now`. */
export function formatUptime(since: string, now: Date = new Date()): string {
  return formatElapsed(Math.max(0, Math.floor((now.getTime() - new Date(since).getTime()) / 60_000)))
}
