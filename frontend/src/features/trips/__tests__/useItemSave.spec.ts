import { beforeEach, describe, expect, it, vi } from 'vitest'

import { addItem, addStop, updateItem, updateLeg, updateStop } from '@/features/trips/api/trips'
import { barePlace, emptyItem } from '@/features/trips/requests'
import type { Trip } from '@/features/trips/types'
import { useItemSave, type ItemSave } from '@/features/trips/useItemSave'

import { item, leg, stop, trip } from './tripFixtures'
import { withTrip } from './withSetup'

vi.mock('@/features/trips/api/trips')

const oslo = stop('Oslo')
const opened = trip({ stops: [oslo], items: [item('old')] })
const hotel = barePlace('Hotel', 61, 11)
const onStopAdded = vi.fn<(id: string | null) => void>()
const request = (values: Partial<ItemSave> = {}): ItemSave => ({
  itemId: null,
  body: emptyItem('stay', { title: 'Hotel', place: hotel }),
  newStop: null,
  movedStop: null,
  stopPlace: hotel,
  way: null,
  onStopAdded,
  ...values,
})
const newStop = { position: 1, arrival_date: '2027-06-03', nights: 2 }
/** The answer to a change of a stop, which also says how computing the ways went. */
const routed = (values: Partial<Trip>) => ({ trip: trip(values), problem: null })
const withItem = trip({ version: 3, stops: [oslo, stop('new-stop')], items: [item('old'), item('new-item')] })

describe('useItemSave', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('adds the stop of a stay first and puts the stay there', async () => {
    const { save, saving } = await withTrip(opened, useItemSave)
    vi.mocked(addStop).mockResolvedValue(routed({ version: 2, stops: [oslo, stop('new-stop')], items: [item('old')] }))
    vi.mocked(addItem).mockResolvedValue(withItem)
    const result = save(request({ newStop }))
    expect(saving.value).toBe(true)
    expect(await result).toBe('new-item')
    expect(addStop).toHaveBeenCalledWith('trip', 1, expect.objectContaining({ ...newStop, place: hotel }))
    expect(onStopAdded).toHaveBeenCalledWith('new-stop')
    expect(addItem).toHaveBeenCalledWith('trip', 2, expect.objectContaining({ stop_id: 'new-stop' }))
    expect(saving.value).toBe(false)
  })

  it('names the new stop even when the item fails, so a second try adds no other', async () => {
    const { save, saving } = await withTrip(opened, useItemSave)
    vi.mocked(addStop).mockResolvedValue(routed({ version: 2, stops: [oslo, stop('new-stop')] }))
    vi.mocked(addItem).mockRejectedValue(new Error('refused'))
    expect(await save(request({ newStop }))).toBeNull()
    expect(onStopAdded).toHaveBeenCalledWith('new-stop')
    expect(saving.value).toBe(false)
  })

  it('saves no item when its stop could not be added or moved', async () => {
    const { save, saving } = await withTrip(opened, useItemSave)
    vi.mocked(addStop).mockRejectedValue(new Error('refused'))
    vi.mocked(updateStop).mockRejectedValue(new Error('refused'))
    expect(await save(request({ newStop }))).toBeNull()
    expect(await save(request({ movedStop: oslo }))).toBeNull()
    expect(addItem).not.toHaveBeenCalled()
    expect(saving.value).toBe(false)
  })

  it('moves the stop to the stay and keeps the rest of it', async () => {
    const { save } = await withTrip(opened, useItemSave)
    vi.mocked(updateStop).mockResolvedValue(routed({ version: 2, stops: [oslo], items: [item('old')] }))
    vi.mocked(updateItem).mockResolvedValue(withItem)
    expect(await save(request({ itemId: 'old', movedStop: oslo }))).toBe('old')
    expect(updateStop).toHaveBeenCalledWith('trip', 1, 'Oslo', expect.objectContaining({ place: hotel, nights: 1 }))
    expect(updateItem).toHaveBeenCalledWith('trip', 2, 'old', expect.objectContaining({ title: 'Hotel' }))
  })

  it('makes a ticket the way of its leg, and is saved even when that fails', async () => {
    const { save } = await withTrip(opened, useItemSave)
    vi.mocked(addItem).mockResolvedValue(withItem)
    vi.mocked(updateLeg).mockRejectedValue(new Error('refused'))
    const way = { leg: leg('Oslo', 'Bergen'), mode: 'train' as const, from: oslo, to: stop('Bergen') }
    expect(await save(request({ way }))).toBe('new-item')
    expect(updateLeg).toHaveBeenCalledWith('trip', 3, 'Oslo-Bergen', expect.objectContaining({ mode: 'train', distance_m: null }))
  })
})
