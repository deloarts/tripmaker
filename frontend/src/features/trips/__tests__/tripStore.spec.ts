import { AxiosError, type AxiosResponse } from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getTrip } from '@/features/trips/api/trips'
import { offlineTrips } from '@/features/trips/offlineTrips'
import { useTripStore } from '@/features/trips/tripStore'

import { trip } from './tripFixtures'

vi.mock('@/features/trips/api/trips')

const failure = (status: number, code: string) =>
  new AxiosError('failed', undefined, undefined, undefined, { status, data: { code } } as AxiosResponse)

async function opened() {
  vi.mocked(getTrip).mockResolvedValue(trip())
  const store = useTripStore()
  await store.open('trip')
  return store
}

describe('tripStore', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('runs changes one after the other, each on the version before it', async () => {
    const store = await opened()
    const versions: number[] = []
    const change = async (_: string, version: number) => {
      versions.push(version)
      await Promise.resolve()
      return trip({ version: version + 1 })
    }
    const both = Promise.all([store.run(change), store.run(change)])
    expect(store.pending).toBe(2)
    await both
    expect(versions).toEqual([1, 2])
    expect(store.trip?.version).toBe(3)
    await vi.waitFor(() => expect(store.pending).toBe(0))
  })

  it('brings in the version of somebody else after a clash and goes on', async () => {
    const store = await opened()
    vi.mocked(getTrip).mockResolvedValue(trip({ version: 7, title: 'Theirs' }))
    await expect(store.run(() => Promise.reject(failure(409, 'TripChangedError')))).rejects.toThrow('failed')
    expect(store.trip?.title).toBe('Theirs')
    const { problem } = await store.run(async (_, version) => ({ trip: trip({ version: version + 1 }), problem: 'no_route' }) as never)
    expect(store.trip?.version).toBe(8)
    expect(problem).toBe('no_route')
  })

  it('reads the trip again only for a version it does not have yet', async () => {
    const store = await opened()
    await store.heard(1)
    expect(getTrip).toHaveBeenCalledTimes(1)
    vi.mocked(getTrip).mockResolvedValue(trip({ version: 2 }))
    await store.heard(2)
    expect(store.trip?.version).toBe(2)
  })

  it('drops an answer that arrives after a newer one', async () => {
    const store = await opened()
    await store.run(async () => trip({ version: 5 }))
    await store.reload()
    expect(store.trip?.version).toBe(5)
  })

  it('falls back to the copy on the device without a connection, read only', async () => {
    vi.mocked(getTrip).mockRejectedValue(new AxiosError('Network Error'))
    vi.spyOn(offlineTrips, 'read').mockResolvedValue(trip({ title: 'Kept' }))
    const store = useTripStore()
    await store.open('trip')
    expect(store.trip?.title).toBe('Kept')
    expect(store.canEdit).toBe(false)
  })

  it('tells a missing trip from one that could not be loaded', async () => {
    const store = useTripStore()
    vi.mocked(getTrip).mockRejectedValue(failure(404, 'TripNotFoundError'))
    await store.open('gone')
    expect(store.missing).toBe('not_found')
    vi.mocked(getTrip).mockRejectedValue(failure(500, 'x'))
    await store.open('other')
    expect(store.missing).toBe('failed')
  })
})
