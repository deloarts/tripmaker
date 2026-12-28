import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { offlineUser } from '@/core/stores/offlineUser'
import type { CurrentUserResponse } from '@/core/types/user'
import { offlineTrips } from '@/features/trips/offlineTrips'

import { fakeCaches } from './fakeCaches'
import { item, trip } from './tripFixtures'

const user = (id: string) => ({ id, language: 'en-GB' }) as CurrentUserResponse
const ticket = { id: 'doc-1', file_name: 'ticket.pdf' }
const withTicket = trip({ items: [item('ferry', { documents: [ticket] as never })] })
let caches: ReturnType<typeof fakeCaches>
const fetchFile = vi.fn<typeof fetch>()
const addresses = () => [...(caches.stores.get('offline-trips')?.keys() ?? [])].map((url) => new URL(url).pathname)

describe('trips kept on the device', () => {
  beforeEach(() => {
    localStorage.clear()
    caches = fakeCaches()
    vi.stubGlobal('caches', caches.storage)
    fetchFile.mockReset().mockImplementation(async () => new Response('%PDF'))
    vi.stubGlobal('fetch', fetchFile)
    offlineUser.seen(user('anna'))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('keeps the trip, its documents and the profile that opens the app', async () => {
    expect(await offlineTrips.save(withTicket)).toBe(0)
    expect((await offlineTrips.read('trip'))?.title).toBe('Coast')
    expect((await offlineTrips.list()).map((t) => t.id)).toEqual(['trip'])
    expect(offlineTrips.saved.value.has('trip')).toBe(true)
    expect(addresses()).toHaveLength(2)
    expect(offlineUser.read()?.id).toBe('anna')
  })

  it('counts the documents it could not fetch and still keeps the trip', async () => {
    fetchFile.mockRejectedValueOnce(new TypeError('offline'))
    expect(await offlineTrips.save(withTicket)).toBe(1)
    fetchFile.mockResolvedValueOnce(new Response('', { status: 500 }))
    expect(await offlineTrips.save(withTicket)).toBe(1)
    expect(await offlineTrips.read('trip')).not.toBeNull()
  })

  it('brings an existing copy up to date, and makes none of its own', async () => {
    await offlineTrips.refresh(trip({ title: 'Never saved' }))
    expect(await offlineTrips.read('trip')).toBeNull()
    await offlineTrips.save(withTicket)
    await offlineTrips.refresh(trip({ version: 2, title: 'Newer' }))
    expect((await offlineTrips.read('trip'))?.title).toBe('Newer')
  })

  it('removes a trip with its documents, and the profile with the last one', async () => {
    await offlineTrips.save(withTicket)
    await offlineTrips.save(trip({ id: 'other' }))
    await offlineTrips.remove('trip')
    expect(addresses()).toEqual(['/offline/trips/other'])
    expect(offlineUser.read()).not.toBeNull()
    await offlineTrips.drop('other')
    expect(offlineUser.read()).toBeNull()
    expect(offlineTrips.saved.value.size).toBe(0)
  })

  it('does nothing without a cache storage', async () => {
    vi.unstubAllGlobals()
    expect(offlineTrips.available()).toBe(false)
    expect(await offlineTrips.read('trip')).toBeNull()
    expect(await offlineTrips.list()).toEqual([])
    await expect(offlineTrips.refresh(withTicket)).resolves.toBeUndefined()
  })

  it('drops the copies of everybody else when another person signs in', async () => {
    await offlineTrips.save(withTicket)
    caches.stores.set('app-shell', new Map())
    offlineUser.seen(user('anna'))
    expect(caches.stores.has('offline-trips')).toBe(true)
    offlineUser.seen(user('ben'))
    await vi.waitFor(() => expect([...caches.stores.keys()]).toEqual(['app-shell']))
    expect(offlineUser.read()).toBeNull()
  })
})
