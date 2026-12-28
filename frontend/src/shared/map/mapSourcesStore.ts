/**
 * The map types of the instance and which of them the user looks at. The
 * chosen base map belongs to the profile, so it follows the user to every
 * device; the overlays are a passing choice and stay on the device.
 */
import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'

import type { Schemas } from '@/core/api/generated'
import { publicApi } from '@/core/api/auth'
import { webApi } from '@/core/api/webRequest'
import { onSignOut, useCurrentUserStore } from '@/core/stores/currentUserStore'
import { safeStorage } from '@/core/utils/safeStorage'

import type { MapSource } from './types'

type Capabilities = Schemas['MapCapabilitiesResponse']

const OVERLAYS_KEY = 'mapOverlays'
const SOURCES_KEY = 'mapSources'
const NOTHING: Capabilities = { search: false, routes: false, places: false, credit: '' }

function stored<T>(key: string, fallback: T): T {
  try {
    const value = JSON.parse(safeStorage.get(key) ?? 'null') as T | null
    return value ?? fallback
  } catch {
    return fallback
  }
}

export const useMapSourcesStore = defineStore('mapSources', () => {
  const sources = ref<MapSource[]>([])
  const capabilities = ref<Capabilities>(NOTHING)
  const loaded = ref(false)
  /** The map picked on this page; without one the profile's applies. */
  const chosenId = ref<string | null>(null)
  const overlayIds = ref<string[]>(stored<string[]>(OVERLAYS_KEY, []))

  const bases = computed(() => sources.value.filter((s) => s.role === 'base'))
  const overlays = computed(() => sources.value.filter((s) => s.role === 'overlay'))
  const base = computed(
    () => bases.value.find((s) => s.id === (chosenId.value ?? useCurrentUserStore().user?.map_source_id)) ?? bases.value[0] ?? null,
  )
  const activeOverlays = computed(() => overlays.value.filter((s) => overlayIds.value.includes(s.id)))

  // An expired session ends without signing out, and the next person has a map of their own.
  watch(
    () => useCurrentUserStore().user?.id,
    () => (chosenId.value = null),
    { flush: 'sync' },
  )

  async function load() {
    try {
      ;[sources.value, capabilities.value] = await Promise.all([
        webApi.get('/maps/sources'),
        webApi.get('/maps/capabilities'),
      ])
      safeStorage.set(SOURCES_KEY, JSON.stringify(sources.value))
    } catch {
      // Without a connection the last known map types still draw what the
      // device has stored of them.
      if (!sources.value.length) sources.value = stored<MapSource[]>(SOURCES_KEY, [])
      capabilities.value = NOTHING
    } finally {
      loaded.value = true
    }
  }

  /** The map types behind a public link, for a visitor without a session. */
  async function loadShared(token: string) {
    sources.value = (
      await publicApi.get<MapSource[]>(`/trips/${encodeURIComponent(token)}/map-sources`)
    ).data
    capabilities.value = NOTHING
    loaded.value = true
  }

  /** Shows another base map and remembers it on the profile. */
  async function choose(id: string) {
    chosenId.value = id
    const currentUser = useCurrentUserStore()
    if (!currentUser.user) return
    try {
      currentUser.apply(await webApi.patch('/users/me', { body: { map_source_id: id } }))
    } catch {
      // The map has switched already; only the memory of it is missing.
    }
  }

  function setOverlays(ids: string[]) {
    overlayIds.value = ids
    safeStorage.set(OVERLAYS_KEY, JSON.stringify(ids))
  }

  onSignOut(() => {
    sources.value = []
    capabilities.value = NOTHING
    chosenId.value = null
    loaded.value = false
    safeStorage.remove(SOURCES_KEY)
  })

  return {
    sources,
    capabilities,
    loaded,
    bases,
    overlays,
    base,
    overlayIds,
    activeOverlays,
    load,
    loadShared,
    choose,
    setOverlays,
  }
})
