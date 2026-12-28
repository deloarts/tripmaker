import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { webApi } from '@/core/api/webRequest'
import { useCurrentUserStore } from '@/core/stores/currentUserStore'

import { useMapSourcesStore } from '../mapSourcesStore'

const list = [
  { id: 'streets', role: 'base' },
  { id: 'satellite', role: 'base' },
  { id: 'trails', role: 'overlay' },
]
const capabilities = { search: true, routes: true, places: false, credit: '© Router' }

const answers = () =>
  vi.spyOn(webApi, 'get').mockImplementation((async (path: string) => (path === '/maps/sources' ? list : capabilities)) as never)

describe('mapSourcesStore', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('shows the map of the profile, and the first one when that is gone', async () => {
    answers()
    useCurrentUserStore().user = { map_source_id: 'satellite' } as never
    const store = useMapSourcesStore()
    await store.load()
    expect(store.base?.id).toBe('satellite')
    store.sources = store.sources.filter((s) => s.id !== 'satellite')
    expect(store.base?.id).toBe('streets')
  })

  it('shows the next person their own map after a session has run out', async () => {
    answers()
    vi.spyOn(webApi, 'patch').mockRejectedValue(new Error('offline'))
    const currentUser = useCurrentUserStore()
    currentUser.user = { id: 'anna', map_source_id: 'streets' } as never
    const store = useMapSourcesStore()
    await store.load()
    await store.choose('satellite')
    expect(store.base?.id).toBe('satellite')
    currentUser.sessionExpired()
    currentUser.user = { id: 'ben', map_source_id: 'streets' } as never
    expect(store.base?.id).toBe('streets')
  })

  it('keeps the last known maps without a connection, but offers no search', async () => {
    answers()
    await useMapSourcesStore().load()
    setActivePinia(createPinia())
    vi.spyOn(webApi, 'get').mockRejectedValue(new Error('offline'))
    const store = useMapSourcesStore()
    await store.load()
    expect(store.bases).toHaveLength(2)
    expect(store.capabilities.search).toBe(false)
  })

  it('remembers the overlays on the device', async () => {
    answers()
    useMapSourcesStore().setOverlays(['trails'])
    setActivePinia(createPinia())
    const store = useMapSourcesStore()
    await store.load()
    expect(store.activeOverlays.map((s) => s.id)).toEqual(['trails'])
  })
})
