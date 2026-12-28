/** The user's trips, from the backend or, without a connection, the copies on the device. */
import { onMounted, ref } from 'vue'

import { errorStatus } from '@/core/utils/errors'
import { listTrips } from '@/features/trips/api/trips'
import { offlineTrips } from '@/features/trips/offlineTrips'
import type { Trip, TripSummary } from '@/features/trips/types'

/** What the list shows of a whole trip. */
export function summaryOf(trip: Trip): TripSummary {
  return {
    ...trip,
    countries: [...new Set(trip.stops.map((s) => s.place.country_code).filter(Boolean))],
    stops: trip.stops.map((s) => ({ name: s.place.name, lat: s.place.lat, lon: s.place.lon })),
    nights: trip.stops.reduce((sum, s) => sum + s.nights, 0),
    distance_m: trip.legs.reduce((sum, l) => sum + (l.distance_m ?? 0), 0),
    open_bookings: [],
  }
}

export function useTripList() {
  const trips = ref<TripSummary[]>([])
  const state = ref<'loading' | 'ready' | 'device' | 'failed'>('loading')

  async function load() {
    const copies = await offlineTrips.list().catch(() => [] as Trip[])
    try {
      trips.value = await listTrips()
      state.value = 'ready'
    } catch (error) {
      if (errorStatus(error) === null && copies.length) {
        trips.value = copies.map(summaryOf)
        state.value = 'device'
      } else {
        state.value = 'failed'
      }
    }
  }
  onMounted(load)

  return { trips, state, load }
}
