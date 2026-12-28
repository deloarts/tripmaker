import { flushPromises, mount } from '@vue/test-utils'
import { AxiosError, type AxiosResponse } from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import OpenVue from 'openvue/config'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '@/core/i18n'
import { stop, trip } from '@/features/trips/__tests__/tripFixtures'
import { getSharedTrip } from '@/features/trips/api/trips'
import type { PublicTrip } from '@/features/trips/types'
import SharedTripView from '@/features/trips/views/SharedTripView.vue'
import { useMapSourcesStore } from '@/shared/map/mapSourcesStore'

vi.mock('@/features/trips/api/trips')
vi.mock('vue-router', () => ({ useRoute: () => ({ params: { token: 'secret' } }) }))

async function open() {
  vi.spyOn(useMapSourcesStore(), 'loadShared').mockResolvedValue(undefined)
  const wrapper = mount(SharedTripView, {
    global: { plugins: [i18n, OpenVue], stubs: { TripMap: true }, directives: { tooltip: () => undefined } },
  })
  await flushPromises()
  return wrapper
}

describe('SharedTripView', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('shows the trip of the link without a session', async () => {
    vi.mocked(getSharedTrip).mockResolvedValue({
      ...trip({ stops: [stop('Oslo', { nights: 2 })] }),
      costs: [],
      credit: '',
    } as unknown as PublicTrip)
    const wrapper = await open()
    expect(getSharedTrip).toHaveBeenCalledWith('secret')
    expect(wrapper.get('h1').text()).toBe('Coast')
    expect(wrapper.text()).toContain('Oslo')
    expect(wrapper.findAll('.day')).toHaveLength(3)
  })

  it('says that a revoked link no longer works, without offering to try again', async () => {
    vi.mocked(getSharedTrip).mockRejectedValue(
      new AxiosError('x', undefined, undefined, undefined, { status: 404 } as AxiosResponse),
    )
    const wrapper = await open()
    expect(wrapper.findAll('button')).toHaveLength(0)
    expect(wrapper.text()).toContain(i18n.global.t('trips.share.gone'))
  })
})
