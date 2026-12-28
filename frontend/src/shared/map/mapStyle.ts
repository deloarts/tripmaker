/**
 * Turns a map type of the instance into what MapLibre draws. A `style` type
 * is a finished style document; the other kinds become a style with one
 * layer. Overlays are added to whatever style is active.
 */
import type { MapSource } from './types'

export interface TileSource {
  type: 'raster'
  tiles?: string[]
  url?: string
  tileSize: number
  maxzoom: number
  attribution: string
}

export interface MapStyle {
  version: 8
  sources: Record<string, TileSource>
  layers: { id: string; type: 'raster'; source: string }[]
}

/** The address for the theme; without a dark variant both share one. */
export function sourceUrl(source: MapSource, dark: boolean): string {
  return (dark && source.url_dark) || source.url
}

export function tileSource(source: MapSource, dark: boolean): TileSource {
  const url = sourceUrl(source, dark)
  const common = {
    type: 'raster' as const,
    tileSize: source.tile_size,
    maxzoom: source.max_zoom,
    attribution: safeAttribution(source.attribution),
  }
  return source.kind === 'pmtiles'
    ? { ...common, url: url.startsWith('pmtiles://') ? url : `pmtiles://${url}` }
    : { ...common, tiles: [url] }
}

/** The style document, or the address of one. */
export function styleOf(source: MapSource, dark: boolean): string | MapStyle {
  if (source.kind === 'style') return sourceUrl(source, dark)
  return {
    version: 8,
    sources: { base: tileSource(source, dark) },
    layers: [{ id: 'base', type: 'raster', source: 'base' }],
  }
}

/**
 * Attribution comes from the map type's record and may hold links. Everything
 * but plain links with a web address is dropped, because MapLibre writes the
 * text into the page as HTML.
 */
export function safeAttribution(html: string): string {
  const parsed = new DOMParser().parseFromString(html, 'text/html')
  const clean = document.createElement('span')
  const copy = (from: Node, to: Node) => {
    for (const node of from.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        to.appendChild(document.createTextNode(node.textContent ?? ''))
      } else if (node instanceof Element) {
        const href = node.getAttribute('href') ?? ''
        if (node.tagName === 'A' && /^https?:\/\//.test(href)) {
          const link = document.createElement('a')
          link.href = href
          link.target = '_blank'
          link.rel = 'noopener noreferrer'
          copy(node, link)
          to.appendChild(link)
        } else if (!['SCRIPT', 'STYLE'].includes(node.tagName)) {
          copy(node, to)
        }
      }
    }
  }
  copy(parsed.body, clean)
  return clean.innerHTML
}
