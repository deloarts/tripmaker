/**
 * The trip routes. Every change names the version of the trip it is based on
 * and answers with the whole trip under its next version.
 */
import { publicApi } from '@/core/api/auth'
import { webApi } from '@/core/api/webRequest'
import type {
  FoundPlace,
  ItemRequest,
  LegRequest,
  ListRequest,
  NewStopRequest,
  PlaceCategory,
  PublicTrip,
  ShareRequest,
  StopRequest,
  TripRequest,
  TripRole,
} from '@/features/trips/types'

const of = (trip_id: string, version: number) => ({ path: { trip_id }, query: { version } })

export const listTrips = () => webApi.get('/trips')
/** The trips of others that everybody signed in may look at. */
export const listOpenTrips = () => webApi.get('/trips/open')
/** Who sees a new trip, and whether its owner may choose. */
export const getPrivacyDefaults = () => webApi.get('/settings/privacy')
export const listInvitations = () => webApi.get('/trips/invitations')
export const listBookings = (include_archived: boolean) =>
  webApi.get('/trips/bookings', { query: { include_archived } })
export const getTrip = (trip_id: string) => webApi.get('/trips/{trip_id}', { path: { trip_id } })
export const createTrip = (body: TripRequest) => webApi.post('/trips', { body })
export const updateTrip = (id: string, version: number, body: TripRequest) =>
  webApi.put('/trips/{trip_id}', { ...of(id, version), body })
export const deleteTrip = (trip_id: string) => webApi.delete('/trips/{trip_id}', { path: { trip_id } })
export const moveTrip = (id: string, version: number, start_date: string) =>
  webApi.post('/trips/{trip_id}/move', { ...of(id, version), body: { start_date } })
export const confirmDraft = (id: string, version: number) =>
  webApi.post('/trips/{trip_id}/confirm', of(id, version))
export const duplicateTrip = (trip_id: string, title: string, start_date: string | null) =>
  webApi.post('/trips/{trip_id}/duplicate', { path: { trip_id }, body: { title, start_date } })

export const addStop = (id: string, version: number, body: NewStopRequest) =>
  webApi.post('/trips/{trip_id}/stops', { ...of(id, version), body })
export const orderStops = (id: string, version: number, ids: string[]) =>
  webApi.put('/trips/{trip_id}/stops/order', { ...of(id, version), body: { ids } })
export const updateStop = (trip_id: string, version: number, stop_id: string, body: StopRequest) =>
  webApi.put('/trips/{trip_id}/stops/{stop_id}', { path: { trip_id, stop_id }, query: { version }, body })
export const deleteStop = (trip_id: string, version: number, stop_id: string) =>
  webApi.delete('/trips/{trip_id}/stops/{stop_id}', { path: { trip_id, stop_id }, query: { version } })
export const updateLeg = (trip_id: string, version: number, leg_id: string, body: LegRequest) =>
  webApi.put('/trips/{trip_id}/legs/{leg_id}', { path: { trip_id, leg_id }, query: { version }, body })
export const routeLegs = (id: string, version: number) =>
  webApi.post('/trips/{trip_id}/route', of(id, version))

export const addItem = (id: string, version: number, body: ItemRequest) =>
  webApi.post('/trips/{trip_id}/items', { ...of(id, version), body })
export const orderDay = (trip_id: string, version: number, day: string, entries: { item_id: string; end: boolean }[]) =>
  webApi.put('/trips/{trip_id}/days/{day}/order', { path: { trip_id, day }, query: { version }, body: { entries } })
export const updateItem = (trip_id: string, version: number, item_id: string, body: ItemRequest) =>
  webApi.put('/trips/{trip_id}/items/{item_id}', { path: { trip_id, item_id }, query: { version }, body })
export const confirmItem = (trip_id: string, version: number, item_id: string) =>
  webApi.post('/trips/{trip_id}/items/{item_id}/confirm', { path: { trip_id, item_id }, query: { version } })
/** Removes every item an AI agent drafted and nobody accepted. */
export const discardDrafts = (id: string, version: number) =>
  webApi.delete('/trips/{trip_id}/drafts', of(id, version))
export const deleteItem = (trip_id: string, version: number, item_id: string) =>
  webApi.delete('/trips/{trip_id}/items/{item_id}', { path: { trip_id, item_id }, query: { version } })

export const addList = (id: string, version: number, body: ListRequest) =>
  webApi.post('/trips/{trip_id}/lists', { ...of(id, version), body })
export const updateList = (trip_id: string, version: number, list_id: string, body: ListRequest) =>
  webApi.put('/trips/{trip_id}/lists/{list_id}', { path: { trip_id, list_id }, query: { version }, body })
export const deleteList = (trip_id: string, version: number, list_id: string) =>
  webApi.delete('/trips/{trip_id}/lists/{list_id}', { path: { trip_id, list_id }, query: { version } })

export const addPhoto = (id: string, version: number, body: { file_id: string; day: string | null; caption: string }) =>
  webApi.post('/trips/{trip_id}/photos', { ...of(id, version), body })
export const updatePhoto = (trip_id: string, version: number, photo_id: string, body: { day: string | null; caption: string }) =>
  webApi.put('/trips/{trip_id}/photos/{photo_id}', { path: { trip_id, photo_id }, query: { version }, body })
export const deletePhoto = (trip_id: string, version: number, photo_id: string) =>
  webApi.delete('/trips/{trip_id}/photos/{photo_id}', { path: { trip_id, photo_id }, query: { version } })

export const addMember = (id: string, version: number, body: { user_id?: string; group_id?: string; role: TripRole }) =>
  webApi.post('/trips/{trip_id}/members', { ...of(id, version), body })
export const changeRole = (trip_id: string, version: number, member_id: string, role: TripRole) =>
  webApi.put('/trips/{trip_id}/members/{member_id}', { path: { trip_id, member_id }, query: { version }, body: { role } })
export const removeMember = (trip_id: string, version: number, member_id: string) =>
  webApi.delete('/trips/{trip_id}/members/{member_id}', { path: { trip_id, member_id }, query: { version } })
export const acceptInvitation = (trip_id: string) => webApi.post('/trips/{trip_id}/accept', { path: { trip_id } })
export const declineInvitation = (trip_id: string) => webApi.post('/trips/{trip_id}/decline', { path: { trip_id } })
export const leaveTrip = (trip_id: string) => webApi.post('/trips/{trip_id}/leave', { path: { trip_id } })
export const listGroups = () => webApi.get('/groups/directory')

export const addShare = (id: string, version: number, body: ShareRequest) =>
  webApi.post('/trips/{trip_id}/shares', { ...of(id, version), body })
export const revokeShare = (trip_id: string, version: number, share_id: string) =>
  webApi.delete('/trips/{trip_id}/shares/{share_id}', { path: { trip_id, share_id }, query: { version } })

export function importGpx(id: string, version: number, file: File) {
  const body = new FormData()
  body.append('file', file)
  return webApi.post('/trips/{trip_id}/import-gpx', { ...of(id, version), body })
}

/** Makes a new trip from a trip file. */
export function importTrip(file: File) {
  const body = new FormData()
  body.append('file', file)
  return webApi.post('/trips/import', { body })
}

/** The trip as a trip file (json) or as a file for other apps. */
export function exportTrip(trip_id: string, format: 'tri' | 'gpx' | 'ics'): Promise<Blob> {
  return webApi.get(`/trips/{trip_id}/export.${format}`, {
    path: { trip_id },
    config: { responseType: 'blob' },
  }) as unknown as Promise<Blob>
}

/** A trip behind a public link, read without a session. */
export async function getSharedTrip(token: string): Promise<PublicTrip> {
  return (await publicApi.get<PublicTrip>(`/trips/${encodeURIComponent(token)}`)).data
}

export function searchPlaces(q: string, near: { lat: number; lon: number } | null, signal: AbortSignal): Promise<FoundPlace[]> {
  // Rounding keeps the answer usable for everyone who looks at the same region.
  const bias = near ? { lat: Math.round(near.lat), lon: Math.round(near.lon) } : {}
  return webApi.get('/maps/search', { query: { q, ...bias }, config: { signal } })
}

export const reverseGeocode = (lat: number, lon: number): Promise<FoundPlace | null> =>
  webApi.get('/maps/reverse', { query: { lat, lon } })

/** The road through some points; nothing of it is stored in the trip. */
export const computeRoute = (points: { lat: number; lon: number }[], mode: 'drive' | 'bike' | 'walk') =>
  webApi.post('/maps/route', { body: { points, mode } })

export type PlaceArea = { lat: number; lon: number } | { trip_id: string; leg_id: string }

export const findPlaces = (category: PlaceCategory[], area: PlaceArea): Promise<FoundPlace[]> =>
  webApi.get('/maps/places', { query: { category, ...area } })
