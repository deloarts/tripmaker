import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

import { reverseGeocode } from '@/features/trips/api/trips'
import { emptyItem } from '@/features/trips/requests'
import type { FoundPlace, ItemRequest } from '@/features/trips/types'
import { useMapPicking } from '@/features/trips/useMapPicking'
import { useMapSourcesStore } from '@/shared/map/mapSourcesStore'

import { stop, trip } from './tripFixtures'
import { withTrip } from './withSetup'

vi.mock('@/features/trips/api/trips')

const named = (name: string) => ({ ...stop(name).place, name }) as unknown as FoundPlace
const showForm = vi.fn<(visible: boolean) => void>()
const showPane = vi.fn<(pane: 'panel' | 'map') => void>()
const onPick = vi.fn<() => void>()

async function picking(form: ItemRequest | null = null, role: 'owner' | 'viewer' = 'owner') {
  const itemForm = ref(form)
  const result = await withTrip(trip({ role }), () => useMapPicking({ itemForm, showForm, showPane, onPick }))
  useMapSourcesStore().capabilities = { search: true, routes: true, places: true, credit: '' }
  return { ...result, itemForm }
}

describe('useMapPicking', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('names the clicked place but leaves the pin where it was put', async () => {
    vi.mocked(reverseGeocode).mockResolvedValue(named('Harbour'))
    const { clickMap, picked, pickedLoading } = await picking()
    const done = clickMap({ lat: 1, lon: 2 })
    expect(pickedLoading.value).toBe(true)
    await done
    expect(picked.value).toMatchObject({ name: 'Harbour', lat: 1, lon: 2 })
    expect(pickedLoading.value).toBe(false)
    expect(onPick).toHaveBeenCalledOnce()
    expect(showPane).toHaveBeenCalledWith('panel')
  })

  it('drops the name of a click that was overtaken', async () => {
    let answer!: (place: FoundPlace) => void
    vi.mocked(reverseGeocode).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const { clickMap, pickFound, picked } = await picking()
    const first = clickMap({ lat: 1, lon: 2 })
    pickFound(named('Museum'))
    answer(named('Harbour'))
    await first
    expect(picked.value?.name).toBe('Museum')
  })

  it('ignores clicks of somebody who may only look', async () => {
    const { clickMap, picked } = await picking(null, 'viewer')
    await clickMap({ lat: 1, lon: 2 })
    expect(picked.value).toBeNull()
  })

  it('gives the open form its place and brings it back', async () => {
    vi.mocked(reverseGeocode).mockRejectedValue(new Error('no service'))
    const { pickForItem, clickMap, mode, itemForm, picked } = await picking(emptyItem('activity'))
    pickForItem()
    expect(showForm).toHaveBeenLastCalledWith(false)
    await clickMap({ lat: 1, lon: 2 })
    expect(itemForm.value?.place).toMatchObject({ lat: 1, lon: 2 })
    expect(mode.value).toBe('browse')
    expect(picked.value).toBeNull()
    expect(showForm).toHaveBeenLastCalledWith(true)
  })

  it('draws an area that needs three corners', async () => {
    const { drawArea, clickMap, movePin, undoCorner, endPicking, enclosed, itemForm, corners } = await picking(
      emptyItem('area', { title: 'Old town' }),
    )
    drawArea()
    for (const [lat, lon] of [[0, 0], [0, 2], [2, 2], [9, 9]] as const) await clickMap({ lat, lon })
    undoCorner()
    movePin('corner-0', { lat: 0, lon: 1 })
    await flushPromises()
    expect(enclosed.value).toBe(true)
    endPicking(true)
    expect(itemForm.value?.details.shape).toEqual([[1, 0], [2, 0], [2, 2]])
    expect(itemForm.value?.place?.name).toBe('Old town')
    expect(corners.value).toEqual([])
    drawArea()
    await clickMap({ lat: 5, lon: 5 })
    endPicking(true)
    expect(itemForm.value?.details.shape).toHaveLength(3)
  })
})
