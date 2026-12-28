import { describe, expect, it, vi } from 'vitest'

import { downloadMap, fontsOf, MAX_TILES, tileAt, tilesFor } from '../offlineTiles'
import type { MapSource } from '../types'

const oslo = { lat: 59.913, lon: 10.739 }

describe('offline map', () => {
  it('finds the tile of a point', () => {
    expect(tileAt(oslo, 0)).toEqual({ z: 0, x: 0, y: 0 })
    expect(tileAt(oslo, 10)).toEqual({ z: 10, x: 542, y: 297 })
    expect(tileAt({ lat: 90, lon: 180 }, 3)).toEqual({ z: 3, x: 7, y: 0 })
  })

  it('keeps the overview of a long route and cuts detail at the limit', () => {
    const route = Array.from({ length: 4000 }, (_, i) => [-10 + i * 0.01, 40 + (i % 40) * 0.5])
    const tiles = tilesFor([oslo], route, 19)
    expect(tiles).toHaveLength(MAX_TILES)
    expect(tiles[0]).toEqual({ z: 0, x: 0, y: 0 })
    expect(new Set(tiles.map((t) => t.z)).has(6)).toBe(true)
    expect(Math.max(...tilesFor([oslo], [], 19).map((t) => t.z))).toBe(14)
  })

  it('reads the font stacks of a style, also inside expressions', () => {
    const layers = [
      { layout: { 'text-font': ['Noto Regular'] } },
      { layout: { 'text-font': ['case', ['get', 'x'], ['literal', ['Noto Bold']], ['literal', ['Noto Italic']]] } },
      {},
    ]
    const fonts = fontsOf({ sources: {}, layers } as never)
    expect(fonts).toEqual(expect.arrayContaining(['Noto Regular', 'Noto Bold', 'Noto Italic']))
  })

  it('downloads nothing from a map type that does not allow it', async () => {
    const request = vi.spyOn(globalThis, 'fetch')
    const source = { kind: 'raster', allows_offline: false } as MapSource
    await expect(downloadMap(source, false, [oslo], [], vi.fn(), new AbortController().signal)).rejects.toThrow('does not allow')
    expect(request).not.toHaveBeenCalled()
  })
})
