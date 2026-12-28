import { flushPromises, mount } from '@vue/test-utils'
import { AxiosError, type AxiosResponse } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { listTrips } from '@/features/trips/api/trips'
import { offlineTrips } from '@/features/trips/offlineTrips'
import { useTripList } from '@/features/trips/useTripList'

import { stop, trip } from './tripFixtures'

vi.mock('@/features/trips/api/trips')

async function listed() {
  let list!: ReturnType<typeof useTripList>
  mount({
    setup: () => {
      list = useTripList()
      return () => null
    },
  })
  await flushPromises()
  return list
}

describe('useTripList', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('shows the copies of the device without a connection', async () => {
    vi.mocked(listTrips).mockRejectedValue(new AxiosError('offline'))
    vi.spyOn(offlineTrips, 'list').mockResolvedValue([trip({ stops: [stop('Oslo', { nights: 2 }), stop('Bergen')] })])
    const { state, trips } = await listed()
    expect(state.value).toBe('device')
    expect(trips.value[0]).toMatchObject({ id: 'trip', nights: 3 })
  })

  it('says that loading failed when the backend refuses, whatever the device holds', async () => {
    vi.mocked(listTrips).mockRejectedValue(
      new AxiosError('failed', undefined, undefined, undefined, { status: 500 } as AxiosResponse),
    )
    vi.spyOn(offlineTrips, 'list').mockResolvedValue([trip()])
    expect((await listed()).state.value).toBe('failed')
  })
})
