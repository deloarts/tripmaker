/**
 * Trips kept on this device for the road. A copy holds the trip as the
 * backend answered it and the documents of its items; it can be read without
 * a connection but not changed. Signing out removes every copy.
 */
import { ref } from 'vue'

import { onSignOut } from '@/core/stores/currentUserStore'
import { offlineUser } from '@/core/stores/offlineUser'
import { imageUrl } from '@/shared/api/files'
import type { Trip } from '@/features/trips/types'

const CACHE = 'offline-trips'
const address = (id: string) => `/offline/trips/${encodeURIComponent(id)}`
const available = () => 'caches' in globalThis

/** The ids of the trips on this device. */
const saved = ref<Set<string>>(new Set())

async function readAll(): Promise<Trip[]> {
  if (!available()) return []
  const cache = await caches.open(CACHE)
  const trips: Trip[] = []
  for (const request of await cache.keys()) {
    if (!new URL(request.url).pathname.startsWith('/offline/trips/')) continue
    const trip = (await (await cache.match(request))?.json()) as Trip | undefined
    if (trip) trips.push(trip)
  }
  saved.value = new Set(trips.map((t) => t.id))
  return trips
}

const put = (cache: Cache, trip: Trip) =>
  cache.put(address(trip.id), new Response(JSON.stringify(trip), { headers: { 'Content-Type': 'application/json' } }))

const documentUrls = (trip: Trip) =>
  trip.items.flatMap((item) => item.documents.map((d) => imageUrl(d.id, 'original')))

async function keepDocuments(cache: Cache, trip: Trip): Promise<number> {
  let failed = 0
  for (const url of documentUrls(trip)) {
    if (await cache.match(url)) continue
    try {
      const response = await fetch(url, { credentials: 'include' })
      if (response.ok) await cache.put(url, response)
      else failed++
    } catch {
      failed++
    }
  }
  return failed
}

export const offlineTrips = {
  available,
  saved,
  list: readAll,

  async read(id: string): Promise<Trip | null> {
    if (!available()) return null
    const response = await (await caches.open(CACHE)).match(address(id))
    return response ? ((await response.json()) as Trip) : null
  },

  /** Keeps the trip and its documents; answers how many documents could not be fetched. */
  async save(trip: Trip): Promise<number> {
    const cache = await caches.open(CACHE)
    await put(cache, trip)
    offlineUser.remember()
    saved.value = new Set([...saved.value, trip.id])
    return keepDocuments(cache, trip)
  },

  /** Brings an existing copy up to date after the trip was read or changed. */
  async refresh(trip: Trip): Promise<void> {
    if (!available()) return
    try {
      if (!(await caches.has(CACHE))) return
      const cache = await caches.open(CACHE)
      if (!(await cache.match(address(trip.id)))) return
      await put(cache, trip)
      await keepDocuments(cache, trip)
    } catch {
      // The older copy stays.
    }
  },

  /** Removes the copy of a trip the backend no longer shows, if there is one. */
  async drop(id: string): Promise<void> {
    try {
      if (await this.read(id)) await this.remove(id)
    } catch {
      // Without access to the cache storage there is no copy.
    }
  },

  async remove(id: string): Promise<void> {
    const trip = await this.read(id)
    const cache = await caches.open(CACHE)
    await cache.delete(address(id))
    if (trip) for (const url of documentUrls(trip)) await cache.delete(url)
    if (!(await readAll()).length) await this.clear()
  },

  /** The copy of a document on this device. */
  async document(id: string): Promise<Blob | null> {
    if (!available()) return null
    const response = await (await caches.open(CACHE)).match(imageUrl(id, 'original'))
    return response ? await response.blob() : null
  },

  async clear(): Promise<void> {
    saved.value = new Set()
    offlineUser.forget()
  },
}

// The copies themselves go with the profile, also when this page never loaded.
onSignOut(() => {
  saved.value = new Set()
})
