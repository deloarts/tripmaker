import { describe, expect, it, vi } from 'vitest'
import { computed, shallowRef } from 'vue'

import { computeRoute } from '@/features/trips/api/trips'
import { itinerary } from '@/features/trips/itinerary'
import type { Item } from '@/features/trips/types'
import { useDayRound } from '@/features/trips/useDayRound'

import { item, stop, trip } from './tripFixtures'
import { withTrip } from './withSetup'

vi.mock('@/features/trips/api/trips')

const base = stop('Oslo', { nights: 2, arrives_on: '2027-06-01', departs_on: '2027-06-03' })
const visit = (id: string, lat: number): Item =>
  item(id, { stop_id: 'Oslo', start_date: '2027-06-02', place: { ...base.place, name: id, lat } })
const planned = (items: Item[]) =>
  trip({ first_day: '2027-06-01', last_day: '2027-06-03', stops: [base], items })

describe('useDayRound', () => {
  it('shows the computed road until the visits of the day change', async () => {
    const road = { geometry: [], distance_m: 5000, duration_s: 600 }
    vi.mocked(computeRoute).mockResolvedValue(road as never)
    const opened = shallowRef(planned([visit('Museum', 60.1)]))
    const { shownDay, round, computeRound, computing } = await withTrip(opened.value, () =>
      useDayRound(computed(() => itinerary(opened.value))),
    )
    shownDay.value = 2
    const done = computeRound(itinerary(opened.value)[1]!)
    expect(computing.value).toBe(true)
    await done
    expect(round.value).toEqual(road)
    opened.value = planned([visit('Museum', 60.1), visit('Park', 60.2)])
    expect(round.value).toBeNull()
  })
})
