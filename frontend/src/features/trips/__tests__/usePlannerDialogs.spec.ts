import { describe, expect, it, vi } from 'vitest'

import { barePlace } from '@/features/trips/requests'
import type { FoundPlace } from '@/features/trips/types'
import { usePlannerDialogs } from '@/features/trips/usePlannerDialogs'

import { item, stop, trip } from './tripFixtures'
import { withTrip } from './withSetup'

vi.mock('@/features/trips/api/trips')

const oslo = stop('Oslo', { nights: 2, arrives_on: '2027-06-01', departs_on: '2027-06-03' })
const found = (category: string): FoundPlace => ({
  ...oslo.place,
  name: 'Found',
  category,
  website: 'https://example.org',
  phone: '',
})

describe('usePlannerDialogs', () => {
  it('opens the item form empty, for an item and for a booking', async () => {
    const dialogs = await withTrip(trip({ stops: [oslo] }), usePlannerDialogs)
    dialogs.newItem({ kind: 'stay' })
    expect(dialogs.open.item).toBe(true)
    expect(dialogs.itemForm.value?.booking).not.toBeNull()
    dialogs.openItem(item('museum'))
    expect(dialogs.editedItem.value?.id).toBe('museum')
    dialogs.book('stay', barePlace('Hotel', 60, 10))
    expect(dialogs.editedItem.value).toBeNull()
    expect(dialogs.fixedKind.value).toBe(true)
    expect(dialogs.itemForm.value).toMatchObject({ kind: 'stay', stop_id: 'Oslo', place: { name: 'Hotel' } })
  })

  it('gives a found hotel the nights of its stop, and other places no dates', async () => {
    const { addFound, itemForm } = await withTrip(trip({ stops: [oslo] }), usePlannerDialogs)
    addFound(found('hotel'), 'Oslo')
    expect(itemForm.value).toMatchObject({ kind: 'stay', start_date: '2027-06-01', end_date: '2027-06-03' })
    addFound(found('museum'), 'Oslo')
    expect(itemForm.value).toMatchObject({ kind: 'activity', start_date: null, url: 'https://example.org' })
  })

  it('forgets the stay a stop was for when another stop is opened', async () => {
    const { openStopFor, openStop, stopStay, stopDay } = await withTrip(trip(), usePlannerDialogs)
    openStopFor(item('hotel', { start_date: '2027-06-05' }))
    expect([stopStay.value?.id, stopDay.value]).toEqual(['hotel', '2027-06-05'])
    openStop(oslo)
    expect([stopStay.value, stopDay.value]).toEqual([null, null])
  })
})
