/**
 * Keeps a limited part of a map on the device. Only map types whose terms
 * allow it are offered for download, and one download stays below the size
 * such terms usually accept. The files lie in the browser's cache storage,
 * and `offlineRequests` answers the map from there when the network does not.
 */
import type * as MapLibre from 'maplibre-gl'

import { sourceUrl } from './mapStyle'
import type { LatLon, MapSource } from './types'

const CACHE = 'offline-map'
const PROTOCOL = 'offline'

/** The most one download may take, below what OpenFreeMap allows per download. */
export const MAX_TILES = 2500
export const MAX_BYTES = 45 * 1024 * 1024
const PARALLEL = 6
/** Up to this zoom the tiles along the whole route are kept, beyond it only those around the stops. */
const ROUTE_ZOOM = 10
const STOP_ZOOM = 14

export interface Tile {
  z: number
  x: number
  y: number
}

export function tileAt(point: LatLon, z: number): Tile {
  const size = 2 ** z
  const lat = (Math.max(-85.05, Math.min(85.05, point.lat)) * Math.PI) / 180
  const clamp = (n: number) => Math.max(0, Math.min(size - 1, Math.floor(n)))
  return {
    z,
    x: clamp(((point.lon + 180) / 360) * size),
    y: clamp(((1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2) * size),
  }
}

/** The tiles worth keeping, the far ones first, so a limit costs detail and never the overview. */
export function tilesFor(stops: readonly LatLon[], route: readonly number[][], maxZoom: number): Tile[] {
  const tiles = new Map<string, Tile>()
  const add = (tile: Tile, around: number) => {
    const size = 2 ** tile.z
    for (let dx = -around; dx <= around; dx++) {
      for (let dy = -around; dy <= around; dy++) {
        const x = (tile.x + dx + size) % size
        const y = tile.y + dy
        if (y >= 0 && y < size) tiles.set(`${tile.z}/${x}/${y}`, { z: tile.z, x, y })
      }
    }
  }
  const line = route.map(([lon, lat]) => ({ lon: lon!, lat: lat! }))
  for (let z = 0; z <= Math.min(maxZoom, STOP_ZOOM) && tiles.size < MAX_TILES; z++) {
    if (z <= ROUTE_ZOOM) for (const point of line) add(tileAt(point, z), z > 4 ? 1 : 0)
    for (const stop of stops) add(tileAt(stop, z), 1)
  }
  return [...tiles.values()].slice(0, MAX_TILES)
}

const fill = (template: string, tile: Tile) =>
  template.replace('{z}', String(tile.z)).replace('{x}', String(tile.x)).replace('{y}', String(tile.y))

interface StyleDocument {
  sprite?: string | { url: string }[]
  glyphs?: string
  sources: Record<string, { url?: string; tiles?: string[]; maxzoom?: number }>
  layers: { layout?: Record<string, unknown> }[]
}

/** Every font stack a style names, also inside expressions. */
export function fontsOf(style: StyleDocument): string[] {
  const fonts = new Set<string>()
  const collect = (value: unknown) => {
    if (!Array.isArray(value)) return
    if (value.length && value.every((v) => typeof v === 'string') && value[0] !== 'get') {
      fonts.add(value.join(','))
    } else value.forEach(collect)
  }
  for (const layer of style.layers) collect(layer.layout?.['text-font'])
  return [...fonts]
}

export interface Progress {
  done: number
  total: number
}

/** Downloads the map around a trip for offline use and answers with the bytes stored. */
export async function downloadMap(
  source: MapSource,
  dark: boolean,
  stops: readonly LatLon[],
  route: readonly number[][],
  onProgress: (progress: Progress) => void,
  signal: AbortSignal,
): Promise<number> {
  if (!source.allows_offline || !['style', 'raster'].includes(source.kind)) {
    throw new Error('This map type does not allow downloads.')
  }
  const cache = await caches.open(CACHE)
  let bytes = 0
  const keep = async (url: string): Promise<Response | null> => {
    const known = await cache.match(url)
    if (known) return known
    const response = await fetch(url, { signal, credentials: 'omit' })
    if (!response.ok) return null
    const body = await response.arrayBuffer()
    bytes += body.byteLength
    const copy = new Response(body, { headers: { 'Content-Type': response.headers.get('Content-Type') ?? '' } })
    await cache.put(url, copy.clone())
    return copy
  }

  const address = sourceUrl(source, dark)
  const extras: string[] = []
  const templates: { template: string; maxZoom: number }[] = []
  if (source.kind === 'raster') {
    templates.push({ template: address, maxZoom: source.max_zoom })
  } else {
    const style = (await (await keep(address))?.json()) as StyleDocument | undefined
    if (!style) throw new Error('The map style could not be loaded.')
    for (const entry of Object.values(style.sources)) {
      const described = entry.url ? ((await (await keep(entry.url))?.json()) as typeof entry | undefined) : entry
      if (described?.tiles?.[0]) templates.push({ template: described.tiles[0], maxZoom: described.maxzoom ?? STOP_ZOOM })
    }
    const sprites = typeof style.sprite === 'string' ? [style.sprite] : (style.sprite ?? []).map((s) => s.url)
    for (const sprite of sprites) {
      for (const suffix of ['.json', '.png', '@2x.json', '@2x.png']) extras.push(sprite + suffix)
    }
    // Latin letters with their accents; other scripts show once online.
    for (const font of style.glyphs ? fontsOf(style) : []) {
      for (const range of ['0-255', '256-511']) {
        extras.push(style.glyphs!.replace('{fontstack}', encodeURIComponent(font)).replace('{range}', range))
      }
    }
  }
  const perTemplate = Math.floor(MAX_TILES / Math.max(1, templates.length))
  const urls = [
    ...extras,
    ...templates.flatMap(({ template, maxZoom }) =>
      tilesFor(stops, route, maxZoom)
        .slice(0, perTemplate)
        .map((tile) => fill(template, tile)),
    ),
  ]

  let done = 0
  const waiting = [...urls]
  const worker = async () => {
    for (let url = waiting.shift(); url && bytes < MAX_BYTES; url = waiting.shift()) {
      signal.throwIfAborted()
      // A tile that is missing on the server is simply not kept.
      await keep(url).catch((error: unknown) => {
        if (signal.aborted) throw error
      })
      onProgress({ done: ++done, total: urls.length })
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker))
  return bytes
}

async function answer(url: string, signal: AbortSignal): Promise<Response> {
  try {
    const response = await fetch(url, { signal, credentials: 'omit' })
    if (response.ok || response.status === 404) return response
    throw new Error(`The map server answered ${response.status}.`)
  } catch (error) {
    if (signal.aborted) throw error
    const kept = await (await caches.open(CACHE)).match(url)
    if (kept) return kept
    throw error
  }
}

/** Teaches MapLibre the address scheme that falls back to the kept files. */
export function registerOffline(library: typeof MapLibre): void {
  library.addProtocol(PROTOCOL, async (request, controller) => {
    const response = await answer(request.url.slice(PROTOCOL.length + 3), controller.signal)
    if (response.status === 404) throw new Error('This tile does not exist.')
    return { data: request.type === 'json' ? await response.json() : await response.arrayBuffer() }
  })
}

/**
 * Sends the map's requests through the scheme above. It is only used while
 * something is stored, so the usual map keeps loading in its worker.
 */
export async function offlineRequests(): Promise<MapLibre.RequestTransformFunction | undefined> {
  try {
    if (!('caches' in window) || !(await caches.has(CACHE))) return undefined
  } catch {
    return undefined
  }
  return (url) => (/^https?:/.test(url) ? { url: `${PROTOCOL}://${url}` } : { url })
}
