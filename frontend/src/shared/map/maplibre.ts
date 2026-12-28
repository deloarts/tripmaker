/**
 * The only module that loads MapLibre. It is fetched with the first map a
 * user opens, so pages without one stay light.
 */
import type * as MapLibre from 'maplibre-gl'

import { registerOffline } from './offlineTiles'

export type { MapLibre }

let loading: Promise<typeof MapLibre> | null = null

async function load(): Promise<typeof MapLibre> {
  const [library, { default: workerUrl }, { Protocol }] = await Promise.all([
    import('maplibre-gl'),
    import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'),
    import('pmtiles'),
    import('maplibre-gl/dist/maplibre-gl.css'),
  ])
  // The worker is a file of the app itself, as the content security policy asks.
  library.setWorkerUrl(new URL(workerUrl, window.location.href).href)
  library.addProtocol('pmtiles', new Protocol().tile)
  registerOffline(library)
  return library
}

export function loadMapLibre(): Promise<typeof MapLibre> {
  // A failed download is tried again with the next map.
  loading ??= load().catch((error: unknown) => {
    loading = null
    throw error
  })
  return loading
}

export function webGlAvailable(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null
  } catch {
    return false
  }
}
