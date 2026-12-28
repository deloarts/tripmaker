/**
 * The ways of a day. A ticket for the way between two stops belongs to that
 * leg, and one that ends somewhere else, such as an airport, leaves a way to
 * where the night is spent. Visits add the ways from the base to each of them
 * and back. All of it follows from dates and locations, so nothing has to be
 * entered twice or kept in step.
 */
import type { DayEntry, Travel } from '@/features/trips/itinerary'
import { ROUTABLE, TICKET_MODES } from '@/features/trips/kinds'
import type { Item, Leg, Place, PublicItem, Stop } from '@/features/trips/types'
import { isVisit } from '@/features/trips/visits'
import { distanceBetween } from '@/shared/map/geometry'

type AnyItem = Item | PublicItem

export interface Transfer {
  from: Place
  to: Place
  /** In a straight line. */
  distance_m: number
  /** It leads to a visit or back from one, not to or from a ride. */
  visit?: boolean
}

/** An airport or station this close to a stop serves it. */
const SERVES_M = 150_000
/** Closer than this, the way is not worth a line of its own. */
const TRANSFER_MIN_M = 5_000
/** Between two visits also a short way is worth knowing. */
const VISIT_MIN_M = 500
/** Farther than this, something else is missing in the plan. */
const TRANSFER_MAX_M = 250_000

export const isCancelled = (item: AnyItem): boolean =>
  ('booking' in item ? item.booking?.status : item.booking_status) === 'cancelled'

export const isRide = (item: AnyItem) => item.kind === 'transport' && !isCancelled(item)

/** Whether a ride between these locations can be the way between these stops. */
export const connects = (
  ride: { place: Pick<Place, 'lat' | 'lon'> | null; end_place: Pick<Place, 'lat' | 'lon'> | null },
  from: Stop,
  to: Stop,
): boolean =>
  (!ride.place || distanceBetween(ride.place, from.place) < SERVES_M) &&
  (!ride.end_place || distanceBetween(ride.end_place, to.place) < SERVES_M)

/** The ticket for a leg that starts on this date, if one is booked. */
export const ticketFor = (leg: Leg, date: string, from: Stop, to: Stop, items: readonly AnyItem[]): AnyItem | null =>
  items.find(
    (item) => isRide(item) && item.start_date === date && TICKET_MODES[item.subtype] === leg.mode && connects(item, from, to),
  ) ?? null

function transfer(from: Place | null, to: Place | null, shortest = TRANSFER_MIN_M): Transfer | null {
  if (!from || !to) return null
  const distance_m = distanceBetween(from, to)
  return distance_m >= shortest && distance_m <= TRANSFER_MAX_M ? { from, to, distance_m } : null
}

/** Whether something happens right at the airport or station, such as picking up the car. */
export function isAt(entry: DayEntry | undefined, place: Place | null): boolean {
  if (!entry || entry.type !== 'item' || !place) return false
  const where = (entry.end ? entry.item.end_place : null) ?? entry.item.place
  return !!where && distanceBetween(where, place) < TRANSFER_MIN_M
}

/** Whether the leg is a ride one takes rather than a road one can leave for a visit. */
const isFixed = ({ leg, ticket }: Travel) => !!ticket || !ROUTABLE.includes(leg.mode)

/**
 * Where the first visit of a day is reached from, and where the last one
 * leads. A drive to the next base passes the visits on its way; a train or a
 * plane does not, so they lie at the end of it they are close to.
 */
function endsOfRound(travel: readonly Travel[], place: Place, at: Place | null, night: Place | null): { from: Place | null; goal: Place | null } {
  const first = travel.find((way) => !way.leg.days)
  if (!first) return { from: at ?? night, goal: night }
  const [start, end] = [first.from.place, travel.at(-1)!.to.place]
  if (!travel.some(isFixed)) return { from: start, goal: night }
  return distanceBetween(start, place) < distanceBetween(end, place) ? { from: start, goal: start } : { from: end, goal: night }
}

/**
 * The entries of one day with the ways to and from its rides and visits put
 * between them. `before` is where the last night was spent, `night` the next
 * one.
 */
export function withTransfers(entries: DayEntry[], travel: readonly Travel[], before: Stop | null, night: Stop | null): DayEntry[] {
  const result: DayEntry[] = []
  let at: Place | null = travel.at(-1)?.to.place ?? before?.place ?? null
  let goal: Place | null = night?.place ?? null
  /** Whether something on this day already led to `at`. */
  let moved = false
  /** Where the way to the base goes, below 0 when none is open. */
  let arrived = -1
  let visiting = false

  const add = (index: number, way: Transfer | null, key: string, visit = false) => {
    if (way) result.splice(index, 0, { type: 'transfer', key, time: null, ...way, ...(visit ? { visit } : {}) })
  }
  const keyOf = (way: Transfer | null) => (way ? `transfer-${way.from.lat},${way.from.lon}-${way.to.lat},${way.to.lon}` : '')
  const goToBase = () => {
    if (arrived < 0) return
    while (isAt(result[arrived], at)) arrived++
    const way = transfer(at, goal, visiting ? VISIT_MIN_M : undefined)
    add(arrived, way, `home-${arrived}-${keyOf(way)}`, visiting)
    at = goal
    arrived = -1
  }

  for (const entry of entries) {
    if (entry.type !== 'item' || isCancelled(entry.item)) {
      result.push(entry)
      continue
    }
    const { item } = entry
    const starts = !entry.end
    if (starts && isVisit(item) && item.place) {
      const { place } = item
      let from = at
      if (!moved) ({ from, goal } = endsOfRound(travel, place, at, goal))
      add(result.length, transfer(from, place, VISIT_MIN_M), `visit-${item.id}`, true)
      result.push(entry)
      at = place
      moved = visiting = true
      arrived = result.length
      continue
    }
    if (starts && item.kind === 'stay') {
      // Whoever checks in is at the base from then on.
      goToBase()
      if (goal) at = goal
      moved = true
      result.push(entry)
      continue
    }
    if (!isRide(item)) {
      result.push(entry)
      continue
    }
    const arrives = entry.end || !item.end_date || item.end_date === item.start_date
    let from = starts ? item.place : null
    let to = arrives ? item.end_place : null
    // With a single location and nowhere to come from, it is where the ride arrives.
    if (starts && arrives && !to && !at) [from, to] = [null, from]
    // A leg that begins where the ride ends already shows the rest of the way.
    const legGoesOn = to && travel.some((way) => distanceBetween(way.from.place, to) < TRANSFER_MIN_M)
    if (!legGoesOn) {
      let index = result.length
      while (isAt(result[index - 1], from)) index--
      const way = transfer(at, from)
      add(index, way, keyOf(way))
    }
    result.push(entry)
    at = to
    moved = true
    visiting = false
    arrived = arrives && !legGoesOn ? result.length : -1
  }
  goToBase()
  return result
}
