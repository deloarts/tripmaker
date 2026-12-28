import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { i18n } from '@/core/i18n'
import { item, stop, trip } from '@/features/trips/__tests__/tripFixtures'
import PrintableTrip from '@/features/trips/components/PrintableTrip.vue'

const at = (name: string, lat: number, lon: number) => ({ ...stop(name).place, lat, lon })

describe('PrintableTrip', () => {
  it('names both ends and times of a flight, and arrives at the first base after it', () => {
    const flight = item('Flight there', {
      kind: 'transport',
      place: at('VIE', 48.1, 16.5),
      end_place: at('OSL', 60.2, 11.1),
      start_date: '2027-05-17',
      start_time: '09:30:00',
      end_date: '2027-05-17',
      end_time: '11:55:00',
    })
    const plan = trip({ start_date: '2027-05-17', first_day: '2027-05-17', last_day: '2027-05-18', stops: [stop('Oslo', { arrives_on: '2027-05-17', departs_on: '2027-05-18' })], items: [flight] })
    const wrapper = mount(PrintableTrip, { props: { trip: plan, notes: true, confirmations: true }, global: { plugins: [i18n] } })
    const rows = wrapper.findAll('li').map((row) => row.text())
    expect(rows[0]).toContain('09:30 - 11:55')
    expect(rows[0]).toContain('VIE to OSL')
    expect(rows[1]).toContain('Arrive in Oslo')
  })
})
