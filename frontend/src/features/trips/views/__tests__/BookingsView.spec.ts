import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import OpenVue from 'openvue/config'
import ToastService from 'openvue/toastservice'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import { i18n } from '@/core/i18n'
import { listBookings } from '@/features/trips/api/trips'
import type { BookingRow } from '@/features/trips/types'
import BookingsView from '@/features/trips/views/BookingsView.vue'

vi.mock('@/features/trips/api/trips')

const row = (title: string) =>
  ({
    id: title,
    item_id: 'item-1',
    trip_id: 'trip-1',
    trip_title: 'Coast',
    title,
    kind: 'stay',
    subtype: 'hotel',
    place_name: 'Oslo',
    start_date: '2027-06-01',
    end_date: '2027-06-03',
    booking: { status: 'booked', price: null, currency: 'EUR', cancel_until: null },
  }) as unknown as BookingRow

async function open() {
  const page = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: page },
      { path: '/trips/:id', name: 'trip', component: page },
    ],
  })
  await router.push('/')
  const plugins = [i18n, OpenVue, ToastService, createPinia(), router]
  return mount(BookingsView, { global: { plugins, directives: { tooltip: {} } } })
}

describe('BookingsView', () => {
  it('links every booking to its item in the trip', async () => {
    vi.mocked(listBookings).mockResolvedValue([row('Harbour Hotel')])
    const wrapper = await open()
    await flushPromises()
    const link = wrapper.findAll('a').find((a) => a.text() === 'Harbour Hotel')
    expect(link?.attributes('href')).toBe('/trips/trip-1?item=item-1')
  })

  it('shows the answer to the last question, not the one that arrives last', async () => {
    let first!: (rows: BookingRow[]) => void
    vi.mocked(listBookings).mockReturnValueOnce(new Promise((resolve) => (first = resolve)))
    vi.mocked(listBookings).mockResolvedValueOnce([row('With archived')])
    const wrapper = await open()
    await wrapper.get('#bookings-archived').setValue(true)
    await flushPromises()
    first([row('Without archived')])
    await flushPromises()
    expect(wrapper.text()).toContain('With archived')
    expect(wrapper.text()).not.toContain('Without archived')
  })
})
