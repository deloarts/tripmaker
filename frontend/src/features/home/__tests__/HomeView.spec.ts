import { flushPromises, mount } from '@vue/test-utils'
import { AxiosError } from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import OpenVue from 'openvue/config'
import ToastService from 'openvue/toastservice'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import type { Schemas } from '@/core/api/generated'
import { i18n } from '@/core/i18n'
import { useCurrentUserStore } from '@/core/stores/currentUserStore'
import { usePublicInfoStore } from '@/core/stores/publicInfoStore'
import { addDays, isoDate } from '@/core/utils/calendarDates'
import HomeView from '@/features/home/views/HomeView.vue'
import { listInvitations, listTrips } from '@/features/trips/api/trips'
import type { TripSummary } from '@/features/trips/types'

vi.mock('@/features/trips/api/trips')

const page = { template: '<div />' }

async function open() {
  usePublicInfoStore().info = { instance_name: 'Our summer' } as Schemas['PublicInfoResponse']
  useCurrentUserStore().user = {
    full_name: 'Alex Berg',
    nickname: null,
    show_nickname: false,
    effective_permissions: ['write:trips'],
  } as never
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: page },
      { path: '/trips', name: 'trips', component: page },
      { path: '/trips/:id', name: 'trip', component: page },
    ],
  })
  const wrapper = mount(HomeView, { global: { plugins: [i18n, OpenVue, ToastService, router], directives: { tooltip: () => undefined } } })
  await flushPromises()
  return wrapper
}

describe('HomeView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(listInvitations).mockResolvedValue([])
  })

  it('carries the instance name, greets the reader and says that nothing is planned', async () => {
    vi.mocked(listTrips).mockResolvedValue([])
    const wrapper = await open()
    expect(wrapper.get('h1').text()).toBe('Our summer')
    expect(wrapper.text()).toContain('Alex')
    expect(wrapper.text()).toContain('Nothing is planned yet.')
  })

  it('counts down to the next trip and lists what has to be booked first', async () => {
    const today = isoDate(new Date())
    const booking = (title: string, start_date: string | null) => ({
      item_id: title,
      trip_id: 't',
      trip_title: 'Coast',
      title,
      kind: 'stay',
      subtype: '',
      status: 'to_book',
      start_date,
      cancel_until: null,
    })
    vi.mocked(listTrips).mockResolvedValue([
      {
        id: 't',
        title: 'Coast',
        status: 'planned',
        archived: false,
        first_day: addDays(today, 5),
        last_day: addDays(today, 9),
        stops: [],
        countries: [],
        members: [],
        nights: 4,
        distance_m: 0,
        distance_unit: 'km',
        cover_file_id: null,
        open_bookings: [booking('Undated', null), booking('Second', addDays(today, 7)), booking('First', addDays(today, 5))],
      } as unknown as TripSummary,
    ])
    const wrapper = await open()
    expect(wrapper.get('.countdown').text()).toContain('5')
    expect(wrapper.findAll('.open-items strong').map((e) => e.text())).toEqual(['First', 'Second', 'Undated'])
  })

  it('offers another try when the trips cannot be loaded', async () => {
    vi.mocked(listTrips).mockRejectedValue(new AxiosError('Network Error'))
    const wrapper = await open()
    vi.mocked(listTrips).mockResolvedValue([])
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Nothing is planned yet.')
  })
})
