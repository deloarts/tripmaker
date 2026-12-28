/** What a booking form can fill in by itself, from the trip and from the booking before it. */
import { addDays, daysBetween } from '@/core/utils/calendarDates'
import { slotFor } from '@/features/trips/itinerary'
import { TICKET_MODES } from '@/features/trips/kinds'
import { emptyBooking, emptyItem, itemRequest } from '@/features/trips/requests'
import { connects, isCancelled } from '@/features/trips/rides'
import type { Item, ItemKind, ItemRequest, Leg, PlaceRequest, Stop, Trip } from '@/features/trips/types'
import { distanceBetween } from '@/shared/map/geometry'

export type BookingKind = Extract<ItemKind, 'transport' | 'rental' | 'stay'>
export const BOOKING_KINDS: readonly BookingKind[] = ['transport', 'rental', 'stay']

/** The stop a stay with these dates belongs to: the one it shares the most nights with. */
export function stopOfStay(start: string | null, end: string | null, stops: readonly Stop[]): string | null {
  if (!start) return null
  const until = end && end > start ? end : addDays(start, 1)
  let best: { id: string; nights: number } | null = null
  for (const { id, arrives_on, departs_on } of stops) {
    if (!arrives_on || !departs_on) continue
    const nights = daysBetween(arrives_on > start ? arrives_on : start, departs_on < until ? departs_on : until)
    if (nights > (best?.nights ?? 0)) best = { id, nights }
  }
  return best?.id ?? null
}

/** Closer than this, a hotel is in the town of a stop. */
const SAME_TOWN_M = 10_000

/** The stop a stay prolongs: one in the same town that is left on the day the stay begins. */
export const stopToProlong = (stay: ItemRequest, stops: readonly Stop[]): string | null =>
  stops.find(({ place, departs_on }) => !!stay.place && departs_on === stay.start_date && distanceBetween(place, stay.place) <= SAME_TOWN_M)?.id ?? null

/**
 * Where a stay would be a stop of its own: its nights are at no stop, and one
 * more would not move those that are planned. Null when it needs none.
 */
export function newStopFor(stay: ItemRequest, trip: Trip): { position: number; arrival_date: string | null; nights: number } | null {
  const { start_date, end_date, stop_id } = stay
  if (stay.kind !== 'stay' || stop_id || !start_date || stay.booking?.status === 'cancelled') return null
  if (trip.stops.some((stop) => !stop.arrives_on) || stopOfStay(start_date, end_date ?? null, trip.stops)) return null
  const until = end_date && end_date > start_date ? end_date : addDays(start_date, 1)
  const slot = slotFor(start_date, trip)
  const next = trip.stops[slot.position]
  return next && !next.arrival_date && next.arrives_on !== until ? null : { ...slot, nights: daysBetween(start_date, until) }
}

/** Closer than this, two locations are the same house. */
const SAME_HOUSE_M = 50

/** Whether a stay is where its stop is, so the ways of the days start at its door. */
export const isAtStop = (stay: Pick<ItemRequest, 'place'>, stop: Stop): boolean =>
  !!stay.place && distanceBetween(stay.place, stop.place) <= SAME_HOUSE_M

/** The first nights without a stay: at one stop, after the last one, or anywhere in the trip. */
function openNights(trip: Trip, where: { stopId: string | null } | null): Partial<ItemRequest> {
  const open = trip.hints.find((hint) => hint.kind === 'night_without_stay' && (!where || hint.stop_id === where.stopId))
  if (open?.day) return { start_date: open.day, end_date: addDays(open.day, open.amount ?? 1), stop_id: open.stop_id }
  const free = trip.hints.find((hint) => hint.kind === 'night_without_base')?.day
  const start = free ?? (trip.stops.length ? trip.stops.at(-1)!.departs_on : trip.first_day)
  if (start && (!trip.stops.length || (trip.last_day && start < trip.last_day))) {
    return { start_date: start, end_date: addDays(start, 1), stop_id: where?.stopId ?? null }
  }
  return where?.stopId ? { stop_id: where.stopId } : {}
}

/**
 * A new booking with the dates it most likely has. `at` is the place it was
 * picked for and the stop close to it, null when it is far from all of them.
 */
export function newBooking(kind: BookingKind, trip: Trip, at: { place: PlaceRequest; stopId: string | null } | null = null): ItemRequest {
  const values: Partial<ItemRequest> = { booking: { ...emptyBooking(), status: 'booked' } }
  if (kind === 'stay') {
    Object.assign(values, { subtype: 'hotel', ...openNights(trip, at) })
  } else if (kind === 'rental') {
    Object.assign(values, { subtype: 'car', start_date: trip.first_day, end_date: trip.last_day })
  } else {
    // The first ride most likely begins the trip, and the next one ends it.
    const rides = trip.items.filter((item) => item.kind === 'transport' && !isCancelled(item))
    const back = trip.end_date && !rides.some((ride) => ride.start_date === trip.end_date) ? trip.end_date : null
    const day = rides.length ? back : trip.first_day
    Object.assign(values, { subtype: 'flight', start_date: day, end_date: day })
  }
  // A ride to a place close to a stop most likely arrives there.
  if (at) values[kind === 'transport' && at.stopId ? 'end_place' : 'place'] = at.place
  return emptyItem(kind, values)
}

/** The way back under the same booking. The price stays with the way there, so it is not counted twice. */
export function returnRide(item: Item, trip: Trip): ItemRequest {
  const there = itemRequest(item)
  const last = trip.last_day && trip.last_day > (item.end_date ?? item.start_date ?? '') ? trip.last_day : null
  const { operator } = there.details
  return emptyItem('transport', {
    subtype: there.subtype,
    place: there.end_place,
    end_place: there.place,
    start_date: last,
    end_date: last,
    details: operator ? { operator } : {},
    booking: there.booking && { ...there.booking, price: null },
  })
}

/** The leg a ticket could be the way for, when it is still planned another way. */
export function legForRide(form: ItemRequest, trip: Trip): { leg: Leg; mode: Leg['mode']; from: Stop; to: Stop } | null {
  const mode = TICKET_MODES[form.subtype ?? '']
  const { place, end_place } = form
  if (form.kind !== 'transport' || !mode || !form.start_date || !place || !end_place) return null
  for (const leg of trip.legs) {
    const from = trip.stops.find((stop) => stop.id === leg.from_stop_id)
    const to = trip.stops.find((stop) => stop.id === leg.to_stop_id)
    if (leg.mode !== mode && from && to && from.departs_on === form.start_date && connects({ place, end_place }, from, to)) {
      return { leg, mode, from, to }
    }
  }
  return null
}

/** The nights a stop needs to hold all of a stay; null when the stay begins before the stop is reached. */
export function nightsFor(stay: Item, stop: Stop): number | null {
  if (!stay.start_date || !stop.arrives_on || stay.start_date < stop.arrives_on) return null
  return daysBetween(stop.arrives_on, stay.end_date ?? addDays(stay.start_date, 1))
}

export const nightsOf = (stay: Item): number =>
  stay.start_date && stay.end_date ? Math.max(1, daysBetween(stay.start_date, stay.end_date)) : 1
