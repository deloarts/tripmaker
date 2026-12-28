import { flushPromises, shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '@/core/i18n'
import { loadMapLibre } from '@/shared/map/maplibre'
import { useMapSourcesStore } from '@/shared/map/mapSourcesStore'
import TripMap from '@/shared/map/TripMap.vue'

vi.mock('@/shared/map/maplibre', () => ({ loadMapLibre: vi.fn<() => Promise<unknown>>(), webGlAvailable: () => true }))
vi.mock('@/shared/map/offlineTiles', () => ({ offlineRequests: () => Promise.resolve(undefined) }))

const created = vi.fn<(options: unknown) => void>()

/** As much of the library as the map needs to stand. */
class FakeMap {
  touchZoomRotate = { disableRotation: () => undefined }
  constructor(options: unknown) {
    created(options)
  }
  on() {}
  remove() {}
}
class FakeMarker {
  on() {}
  getElement() {
    return document.createElement('button')
  }
  setLngLat() {
    return this
  }
  addTo() {
    return this
  }
  remove() {}
}

const OSLO = { lat: 59.9, lon: 10.7 }
const VIENNA = { lat: 48.1, lon: 16.5 }
const markers = [
  { id: 'a', label: 'Oslo', icon: '', tone: 'stop' as const, ...OSLO },
  { id: 'b', label: 'Vienna', icon: '', tone: 'item' as const, ...VIENNA },
]

async function open(props: Record<string, unknown>) {
  shallowMount(TripMap, { props: { markers, still: true, ...props }, global: { plugins: [i18n] } })
  await flushPromises()
  return created.mock.lastCall?.[0] as { bounds?: number[] }
}

describe('TripMap', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useMapSourcesStore().loaded = true
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    vi.mocked(loadMapLibre).mockResolvedValue({ Map: FakeMap, Marker: FakeMarker } as never)
  })

  it('opens on what the page asks for, not on the far end of a flight', async () => {
    expect((await open({ start: [OSLO] })).bounds).toEqual([10.7, 59.9, 10.7, 59.9])
  })

  it('opens on every pin when nothing is asked for', async () => {
    expect((await open({})).bounds).toEqual([10.7, 48.1, 16.5, 59.9])
  })
})
