/**
 * The order of a day. Whatever somebody dragged stays where it was put, and
 * the app finds a sensible place for the rest: by its time, or else on the
 * right side of the day's rides, since nobody visits a town before the plane
 * there has landed.
 */
import type { ItemEntry } from '@/features/trips/itinerary'
import { isAt, isRide } from '@/features/trips/rides'
import type { Place, Stop } from '@/features/trips/types'
import { isVisit, visitTimes, withVisitAt } from '@/features/trips/visits'
import { distanceBetween } from '@/shared/map/geometry'

/** A time, and whether the entry comes before (-1) or after (1) others with the same one. */
type Moment = readonly [time: string, side: number]
interface Placed {
  entry: ItemEntry
  at: Moment
  /** When it would take place without the rides, which decides between those moved to the same side of one. */
  usual: string
}

/** A ride shorter than this does not decide what comes before and after it. */
const MIN_RIDE_M = 5_000

const compare = (a: Moment, b: Moment) => a[0].localeCompare(b[0]) || a[1] - b[1]
const inOrder = (placed: readonly Placed[]): Placed[] => [...placed].sort((a, b) => compare(a.at, b.at) || a.usual.localeCompare(b.usual))
const positionOf = ({ item, end }: ItemEntry): number | null => (end ? item.end_day_position : item.day_position) ?? null

// Where an entry without a time belongs in the day: leave the bed, do
// something, go to bed.
function usualTime({ end, item }: ItemEntry): string {
  if (end) return '10:00'
  return item.kind === 'stay' ? '18:00' : '12:00'
}

/** Which side of a ride something at this location belongs on: before it (-1), after it (1), or either (0). */
function sideOf({ item, end }: ItemEntry, place: Place | null, before: Stop | null, night: Stop | null): number {
  if (end) return 1
  if (item.end_date && item.end_date !== item.start_date) return -1
  if (item.place && item.end_place) {
    if (!place || distanceBetween(item.place, item.end_place) < MIN_RIDE_M) return 0
    return distanceBetween(item.end_place, place) < distanceBetween(item.place, place) ? 1 : -1
  }
  // With a single location, the trip begins with the ride or ends with it.
  if (!before === !night) return 0
  return before ? -1 : 1
}

/** Moves an entry without a time to the right side of the rides, and of a car picked up or returned there. */
function besideRides(placed: Placed, others: readonly Placed[], before: Stop | null, night: Stop | null): Placed {
  const { entry, at } = placed
  const place = (entry.end ? entry.item.end_place : null) ?? entry.item.place ?? (entry.end ? before : night)?.place ?? null
  let earliest: Moment | null = null
  let latest: Moment | null = null
  for (const [index, { entry: ride }] of others.entries()) {
    if (!isRide(ride.item)) continue
    const side = sideOf(ride, place, before, night)
    if (!side) continue
    const { item } = ride
    const station = side > 0 ? (item.end_place ?? item.place) : (item.place ?? item.end_place)
    const isCar = (other: Placed | undefined) => entry.item.kind !== 'rental' && other?.entry.item.kind === 'rental' && isAt(other.entry, station)
    let edge = index
    while (isCar(others[edge + side])) edge += side
    const [time, rank] = others[edge]!.at
    if (side > 0) earliest = [time, rank + 1]
    else latest ??= [time, rank - 1]
  }
  // There and back on one day: what ends does so before, everything else comes after.
  if (earliest && latest && compare(earliest, latest) > 0) return { ...placed, at: entry.end ? latest : earliest }
  if (earliest && compare(at, earliest) < 0) return { ...placed, at: earliest }
  if (latest && compare(at, latest) > 0) return { ...placed, at: latest }
  return placed
}

/** The order the app gives a day by itself. */
function usualOrder(entries: readonly ItemEntry[], before: Stop | null, night: Stop | null): ItemEntry[] {
  const visits = entries.filter((entry) => !entry.end && isVisit(entry.item))
  const times = visitTimes(visits.map((entry) => entry.item))
  // Stored times have seconds, the usual ones do not.
  const place = (entry: ItemEntry, usual: string): Placed => {
    const time = (entry.time ?? usual).slice(0, 5)
    return { entry, at: [time, 0], usual: time }
  }
  const beside = (others: readonly Placed[]) => (placed: Placed) =>
    placed.entry.time || isRide(placed.entry.item) ? placed : besideRides(placed, others, before, night)
  // Bookings first, so that a visit also waits for the car.
  const rest = inOrder(entries.filter((entry) => !visits.includes(entry)).map((entry) => place(entry, usualTime(entry))))
  // A bed without a time stands anywhere, so it never separates a ride from the car.
  const fixed = (placed: Placed) => !!placed.entry.time || placed.entry.item.kind !== 'stay'
  const bookings = inOrder(rest.map(beside(rest.filter(fixed))))
  const placedVisits = visits.map((entry, index) => place(entry, times[index]!)).map(beside(bookings.filter(fixed)))
  // The list decides between equals, as it does between two visits without a time.
  const listed = new Map([...bookings, ...placedVisits].map((placed) => [placed.entry, placed]))
  return inOrder(entries.map((entry) => listed.get(entry)!)).map(({ entry }) => entry)
}

/**
 * The entries of a day in their order. Those with a position keep it, except
 * that times always follow each other, also when one was changed later. The
 * others join them by their time, or behind what they usually follow.
 */
export function ordered(entries: readonly ItemEntry[], before: Stop | null, night: Stop | null): ItemEntry[] {
  const usual = usualOrder(entries, before, night)
  const result = usual.filter((entry) => positionOf(entry) !== null).sort((a, b) => positionOf(a)! - positionOf(b)!)
  if (!result.length) return usual
  const timed = result.filter((entry) => entry.time).sort((a, b) => a.time!.localeCompare(b.time!))
  result.forEach((entry, index) => {
    if (entry.time) result[index] = timed.shift()!
  })
  usual.forEach((entry, index) => {
    if (positionOf(entry) !== null) return
    const { time } = entry
    if (!time) {
      result.splice(index ? result.indexOf(usual[index - 1]!) + 1 : 0, 0, entry)
      return
    }
    const last = result.reduce((found, other, at) => (other.time && other.time <= time ? at : found), -1)
    const next = result.findIndex((other) => other.time && other.time > time)
    result.splice(last >= 0 ? last + 1 : next >= 0 ? next : result.length, 0, entry)
  })
  return result
}

/** The entries with one of them, or a new one, moved to `index`. Null when nothing changes or two times would contradict each other. */
export function withEntryAt(entries: readonly ItemEntry[], entry: ItemEntry, index: number): ItemEntry[] | null {
  const known = new Map([...entries, entry].map((other) => [other.key, other]))
  const slim = (other: ItemEntry) => ({ id: other.key, start_time: other.time })
  return withVisitAt(entries.map(slim), slim(entry), index)?.map(({ id }) => known.get(id)!) ?? null
}
