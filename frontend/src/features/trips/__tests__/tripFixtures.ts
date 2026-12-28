import type { Item, Leg, Stop, Trip } from '@/features/trips/types'

const place = (name: string, lat: number, lon: number) => ({
  name,
  lat,
  lon,
  address: '',
  country_code: '',
  provider: '',
  provider_id: '',
  hidden: false,
  time_zone: 'Europe/Oslo',
})

export function stop(id: string, values: Partial<Stop> = {}): Stop {
  return {
    id,
    place: place(id, 60, 10),
    nights: 1,
    arrival_date: null,
    arrival_time: null,
    departure_time: null,
    arrives_on: null,
    departs_on: null,
    note: '',
    ...values,
  } as Stop
}

export function leg(from: string, to: string, values: Partial<Leg> = {}): Leg {
  return {
    id: `${from}-${to}`,
    from_stop_id: from,
    to_stop_id: to,
    mode: 'drive',
    source: 'line',
    distance_m: 1000,
    duration_s: null,
    days: 0,
    via: [],
    note: '',
    geometry: [
      [10, 60],
      [11, 61],
    ],
    ...values,
  } as Leg
}

export function item(id: string, values: Partial<Item> = {}): Item {
  return {
    id,
    kind: 'activity',
    title: id,
    subtype: '',
    stop_id: null,
    place: null,
    end_place: null,
    start_date: null,
    start_time: null,
    end_date: null,
    end_time: null,
    note: '',
    url: '',
    details: {},
    booking: null,
    documents: [],
    draft: false,
    ...values,
  } as Item
}

export function trip(values: Partial<Trip> = {}): Trip {
  return {
    id: 'trip',
    version: 1,
    title: 'Coast',
    role: 'owner',
    currency: 'EUR',
    distance_unit: 'km',
    start_date: null,
    end_date: null,
    first_day: null,
    last_day: null,
    stops: [],
    legs: [],
    items: [],
    lists: [],
    photos: [],
    members: [],
    hints: [],
    ...values,
  } as unknown as Trip
}
