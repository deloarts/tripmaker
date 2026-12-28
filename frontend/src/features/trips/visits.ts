/**
 * The visits of a day: what one goes to see, do or eat, in its order. They
 * are items of the plan like any other and never move a base or its nights.
 */
import type { Day, DayEntry } from '@/features/trips/itinerary'
import { VISIT_KINDS } from '@/features/trips/kinds'
import type { Item, PublicItem, Stop } from '@/features/trips/types'
import { distanceBetween } from '@/shared/map/geometry'
import type { LatLon } from '@/shared/map/types'

type AnyItem = Item | PublicItem

export const isVisit = (item: Pick<AnyItem, 'kind'>): boolean => VISIT_KINDS.includes(item.kind)

/** A visit for any day at its base: nobody has picked the day yet. */
export const isOpenVisit = (item: AnyItem): boolean => isVisit(item) && !item.start_date && !!item.stop_id

/** The visits for any day at one base. */
export const openVisitsAt = <T extends AnyItem>(items: readonly T[], stopId: string): T[] =>
  items.filter((item) => item.stop_id === stopId && isOpenVisit(item))

const NOON = '12:00'

/**
 * When each visit of a day takes place, for sorting. One without a time stays
 * between the timed ones next to it in the list, around noon if they allow.
 */
export function visitTimes(visits: readonly { start_time: string | null }[]): string[] {
  let before = ''
  return visits.map(({ start_time }, index) => {
    if (start_time) {
      if (start_time > before) before = start_time
      return start_time
    }
    if (before > NOON) return before
    const after = visits.slice(index).find((visit) => visit.start_time)?.start_time
    return after && after < NOON ? after : NOON
  })
}

/** The visits of a day in the order they are shown. */
export const visitsOf = (entries: readonly DayEntry[]): AnyItem[] =>
  entries.flatMap((entry) => (entry.type === 'item' && !entry.end && isVisit(entry.item) ? [entry.item] : []))

/**
 * The visits with one of them, or a new one, moved to `index`. Null when
 * nothing changes or when two of them would contradict their times.
 */
export function withVisitAt<T extends Pick<AnyItem, 'id' | 'start_time'>>(
  visits: readonly T[],
  visit: T,
  index: number,
): T[] | null {
  const from = visits.findIndex((other) => other.id === visit.id)
  const order = visits.filter((other) => other.id !== visit.id)
  order.splice(index, 0, visit)
  if (from >= 0 && order.every((other, i) => other.id === visits[i]!.id)) return null
  const times = order.flatMap((other) => other.start_time ?? [])
  return times.every((time, i) => !i || times[i - 1]! <= time) ? order : null
}

/** Where the day is spent, which is the base of what is planned on it. */
export const baseOf = (day: Day): Stop | null => day.night ?? day.stop

/** Half a degree, about a day trip away. */
const DAY_TRIP_DEG = 0.5

/** The closest stop within a day trip's distance, as the likely home of a place. */
export function nearStop(stops: readonly Stop[], point: LatLon): string | null {
  const scale = Math.cos((point.lat * Math.PI) / 180)
  let best: { id: string; distance: number } | null = null
  for (const { id, place } of stops) {
    const distance = Math.hypot(place.lat - point.lat, (place.lon - point.lon) * scale)
    if (distance < DAY_TRIP_DEG && (!best || distance < best.distance)) best = { id, distance }
  }
  return best?.id ?? null
}

export interface Round {
  points: LatLon[]
  mode: 'drive' | 'walk'
}

/** Farther apart than this, two points are not on one road trip. */
const MAX_GAP_M = 250_000
/** A round this short is walked. */
const WALK_M = 4_000
const MAX_POINTS = 25

/** The points a day leads through from base to base, null without a visit to go to. */
export function roundOf(day: Day): Round | null {
  const points: LatLon[] = []
  for (const entry of day.entries) {
    if (entry.type !== 'transfer' || !entry.visit) continue
    for (const { lat, lon } of [entry.from, entry.to]) {
      const last = points.at(-1)
      if (last?.lat !== lat || last.lon !== lon) points.push({ lat, lon })
    }
  }
  if (points.length < 2 || points.length > MAX_POINTS) return null
  const gaps = points.slice(1).map((point, index) => distanceBetween(points[index]!, point))
  if (gaps.some((gap) => gap > MAX_GAP_M)) return null
  return { points, mode: gaps.reduce((sum, gap) => sum + gap, 0) <= WALK_M ? 'walk' : 'drive' }
}
