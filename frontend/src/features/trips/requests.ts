/** Turns what a trip answer holds back into what a change sends. */
import type {
  BookingRequest,
  FoundPlace,
  Item,
  ItemKind,
  ItemRequest,
  Leg,
  LegRequest,
  Place,
  PlaceRequest,
  Stop,
  StopRequest,
  Trip,
  TripRequest,
} from '@/features/trips/types'

export function placeRequest(place: Place | FoundPlace | PlaceRequest): PlaceRequest {
  return {
    name: place.name,
    lat: place.lat,
    lon: place.lon,
    address: place.address,
    country_code: place.country_code,
    provider: place.provider,
    provider_id: place.provider_id,
    hidden: 'hidden' in place && !!place.hidden,
  }
}

/** A point on the map nobody has named yet. */
export const barePlace = (name: string, lat: number, lon: number): PlaceRequest => ({
  name,
  lat,
  lon,
  address: '',
  country_code: '',
  provider: '',
  provider_id: '',
  hidden: false,
})

export function tripRequest(trip: Trip): TripRequest {
  return {
    title: trip.title,
    description: trip.description,
    start_date: trip.start_date,
    end_date: trip.end_date,
    currency: trip.currency,
    distance_unit: trip.distance_unit,
    daily_drive_limit_minutes: trip.daily_drive_limit_minutes,
    status: trip.status,
    archived: trip.archived,
    visibility: trip.visibility,
    cover_file_id: trip.cover_file_id,
  }
}

export function stopRequest(stop: Stop): StopRequest {
  return {
    place: placeRequest(stop.place),
    nights: stop.nights,
    arrival_date: stop.arrival_date,
    arrival_time: stop.arrival_time,
    departure_time: stop.departure_time,
    note: stop.note,
  }
}

export function legRequest(leg: Leg): LegRequest {
  // Only typed values go back; without them the backend routes the leg again.
  const typed = leg.source === 'typed'
  return {
    mode: leg.mode,
    distance_m: typed ? leg.distance_m : null,
    duration_s: typed ? leg.duration_s : null,
    days: leg.days,
    via: leg.via.map(placeRequest),
    note: leg.note,
  }
}

export const emptyBooking = (): BookingRequest => ({
  status: 'to_book',
  booked_with: '',
  confirmation: '',
  price: null,
  currency: '',
  paid: 'unpaid',
  cancel_until: null,
  contact: '',
})

export function emptyItem(kind: ItemKind, values: Partial<ItemRequest> = {}): ItemRequest {
  return {
    kind,
    title: '',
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
    document_ids: [],
    ...values,
  }
}

export function itemRequest(item: Item): ItemRequest {
  return {
    kind: item.kind,
    title: item.title,
    subtype: item.subtype,
    stop_id: item.stop_id,
    place: item.place && placeRequest(item.place),
    end_place: item.end_place && placeRequest(item.end_place),
    start_date: item.start_date,
    start_time: item.start_time,
    end_date: item.end_date,
    end_time: item.end_time,
    note: item.note,
    url: item.url,
    details: { ...item.details },
    booking: item.booking && { ...item.booking },
    document_ids: item.documents.map((d) => d.id),
  }
}
