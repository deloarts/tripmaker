/**
 * A trip as its days: where each day is spent, what is planned on it, and the
 * travel that leads into it. Most days have no travel at all.
 */
import { addDays } from '@/core/utils/calendarDates'
import { ordered } from '@/features/trips/dayOrder'
import { isCancelled, ticketFor, withTransfers, type Transfer } from '@/features/trips/rides'
import { isOpenVisit, isVisit } from '@/features/trips/visits'
import type { Item, Leg, PublicItem, Stop } from '@/features/trips/types'

type AnyItem = Item | PublicItem

export interface ItemEntry {
  type: 'item'
  key: string
  time: string | null
  item: AnyItem
  /** The item ends on this day, such as a check-out. */
  end: boolean
}

/** What is planned, and the ways to and from its rides and visits. */
export type DayEntry = ItemEntry | ({ type: 'transfer'; key: string; time: null } & Transfer)

export interface Travel {
  leg: Leg
  from: Stop
  to: Stop
  /** The booked ride this leg is made with. */
  ticket: AnyItem | null
}

export interface Day {
  /** Null while the trip has no dates; the days are then only numbered. */
  date: string | null
  /** The number of the day, starting at 1. */
  number: number
  /** Where the day is spent: the night's stop, or on a day without a night the last one reached or left. */
  stop: Stop | null
  /** Where the night after this day is spent. */
  night: Stop | null
  /** The beds planned for that night. */
  stays: AnyItem[]
  /** The legs that lead into this day, in travelling order. One through the night left on the day before. */
  travel: Travel[]
  /** The stops reached on this day. */
  arrivals: Stop[]
  /** Those of them without a night, which are only visited. */
  passing: Stop[]
  /** Between two stops the whole day, as on a long crossing. */
  underway: boolean
  entries: DayEntry[]
  /** The ways between the base and the day's rides, as if there were no visits. */
  access: DayEntry[]
}

/** The entry for the day an item starts. */
export const startOf = (item: AnyItem): ItemEntry => ({ type: 'item', key: `item-${item.id}`, time: item.start_time, item, end: false })

/** What is planned on a day, without the ways between. */
export const plannedOn = (day: Day): ItemEntry[] => day.entries.filter((entry) => entry.type === 'item')

export interface PlannedTrip {
  first_day: string | null
  last_day: string | null
  stops: Stop[]
  legs: Leg[]
  items: readonly AnyItem[]
}

/** Longer than this is a mistyped date, not a trip. */
const MAX_DAYS = 400

/** Any date will do to count the days of a trip that has none. */
const COUNTING_FROM = '2000-01-01'

interface Visit {
  stop: Stop
  arrives: string
  departs: string
}

/** When each stop is reached and left; counted from an arbitrary day while the trip has no dates. */
function visitsOf(trip: PlannedTrip): Visit[] {
  if (trip.first_day) {
    return trip.stops.flatMap((stop) =>
      stop.arrives_on ? [{ stop, arrives: stop.arrives_on, departs: stop.departs_on ?? stop.arrives_on }] : [],
    )
  }
  const legDays = new Map(trip.legs.map((leg) => [leg.to_stop_id, leg.days]))
  let reached = COUNTING_FROM
  return trip.stops.map((stop, index) => {
    const arrives = index ? addDays(reached, legDays.get(stop.id) ?? 0) : reached
    reached = addDays(arrives, stop.nights)
    return { stop, arrives, departs: reached }
  })
}

export function itinerary(trip: PlannedTrip): Day[] {
  const visits = visitsOf(trip)
  const first = trip.first_day ?? visits[0]?.arrives
  const last = trip.last_day ?? visits.at(-1)?.departs
  if (!first || !last) return []
  const days = new Map<string, Day>()
  for (let date = first; date <= last && days.size < MAX_DAYS; date = addDays(date, 1)) {
    days.set(date, {
      date: trip.first_day ? date : null,
      number: days.size + 1,
      stop: null,
      night: null,
      stays: [],
      travel: [],
      arrivals: [],
      passing: [],
      underway: false,
      entries: [],
      access: [],
    })
  }

  const legs = new Map(trip.legs.map((leg) => [leg.from_stop_id, leg]))
  const tickets = new Set<string>()
  visits.forEach(({ stop, arrives, departs }, index) => {
    const arrival = days.get(arrives)
    if (arrival) {
      arrival.arrivals.push(stop)
      arrival.stop = stop
    }
    for (let date = arrives; date < departs; date = addDays(date, 1)) {
      const day = days.get(date)
      if (!day) break
      day.stop = day.night = stop
    }
    const departure = days.get(departs)
    if (departure) departure.stop ??= stop
    const leg = legs.get(stop.id)
    const next = visits[index + 1]
    if (!leg || !next || leg.to_stop_id !== next.stop.id) return
    const open = trip.items.filter((item) => !tickets.has(item.id))
    const ticket = trip.first_day ? ticketFor(leg, departs, stop, next.stop, open) : null
    if (ticket) tickets.add(ticket.id)
    days.get(leg.days ? addDays(departs, 1) : departs)?.travel.push({ leg, from: stop, to: next.stop, ticket })
    if (!leg.days) return
    for (let date = addDays(departs, 1); date < next.arrives; date = addDays(date, 1)) {
      const day = days.get(date)
      if (!day) break
      day.underway = true
    }
  })

  const planned = new Map<string, ItemEntry[]>([...days.keys()].map((date) => [date, []]))
  const put = (date: string | null, entry: ItemEntry) => {
    if (date) planned.get(date)?.push(entry)
  }
  for (const item of trip.items) {
    if (item.kind === 'stay' && item.start_date && !isCancelled(item)) {
      const until = item.end_date ?? addDays(item.start_date, 1)
      for (let date = item.start_date; date < until; date = addDays(date, 1)) {
        const day = days.get(date)
        if (!day) break
        day.stays.push(item)
      }
    }
    // A ticket stands with its leg.
    if (tickets.has(item.id)) continue
    put(item.start_date, startOf(item))
    if (item.end_date && item.end_date !== item.start_date) {
      put(item.end_date, { type: 'item', key: `end-${item.id}`, time: item.end_time, item, end: true })
    }
  }
  let before: Stop | null = null
  for (const [date, day] of days) {
    const entries = ordered(planned.get(date)!, before, day.night)
    day.passing = day.arrivals.filter((stop) => !stop.nights && (day.night || stop !== day.stop))
    day.entries = withTransfers(entries, day.travel, before, day.night)
    const withoutVisits = entries.filter((entry) => entry.end || !isVisit(entry.item))
    day.access = withTransfers(withoutVisits, day.travel, before, day.night).filter((entry) => entry.type === 'transfer')
    before = day.night
  }
  return [...days.values()]
}

/** How many days a trip has, from its dates or else from its nights; 0 while there is nothing to count. */
export function dayCount(trip: { first_day: string | null; last_day: string | null; nights: number; stops: readonly unknown[] }): number {
  if (trip.first_day && trip.last_day) {
    const [first, last] = [trip.first_day, trip.last_day].map((day) => Date.parse(day))
    return Math.round((last! - first!) / 86_400_000) + 1
  }
  return trip.stops.length ? trip.nights + 1 : 0
}

/**
 * Where a new stop for this date goes in the order, and its fixed arrival
 * when the stops before it do not already lead to that date.
 */
export function slotFor(date: string, trip: Pick<PlannedTrip, 'stops'> & { start_date: string | null }): { position: number; arrival_date: string | null } {
  const later = trip.stops.findIndex((stop) => stop.arrives_on !== null && stop.arrives_on > date)
  const position = later < 0 ? trip.stops.length : later
  const reached = position ? trip.stops[position - 1]!.departs_on : trip.start_date
  return { position, arrival_date: reached === date ? null : date }
}

/** The items nobody has given a day yet. A visit for any day at a base is planned and none of them. */
export const ideas = <T extends AnyItem>(items: readonly T[]): T[] => items.filter((item) => !item.start_date && !isOpenVisit(item))

/** How far and how long the trip drives and travels in all. */
export function totals(legs: readonly Leg[]): { distance: number; duration: number } {
  return legs.reduce(
    (sum, leg) => ({
      distance: sum.distance + (leg.distance_m ?? 0),
      duration: sum.duration + (leg.duration_s ?? 0),
    }),
    { distance: 0, duration: 0 },
  )
}
