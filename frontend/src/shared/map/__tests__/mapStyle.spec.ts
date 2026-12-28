import { describe, expect, it } from 'vitest'

import { safeAttribution, styleOf, type MapStyle } from '../mapStyle'
import type { MapSource } from '../types'

const source = (values: Partial<MapSource>) =>
  ({
    id: 's',
    name: 'Map',
    kind: 'raster',
    role: 'base',
    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
    url_dark: '',
    attribution: '© Example',
    max_zoom: 18,
    tile_size: 256,
    allows_offline: false,
    ...values,
  }) as MapSource

describe('styleOf', () => {
  it('uses a style document as it is, dark only where there is one', () => {
    const light = source({ kind: 'style', url: 'https://a.example.com/light' })
    expect(styleOf(light, true)).toBe('https://a.example.com/light')
    expect(styleOf({ ...light, url_dark: 'https://a.example.com/dark' }, true)).toBe('https://a.example.com/dark')
  })

  it('wraps tiles and tile archives into a style with their credit', () => {
    const raster = styleOf(source({}), false) as MapStyle
    expect(raster.sources.base).toMatchObject({ tiles: ['https://tiles.example.com/{z}/{x}/{y}.png'], attribution: '© Example' })
    const archive = styleOf(source({ kind: 'pmtiles', url: 'https://a.example.com/x.pmtiles' }), false) as MapStyle
    expect(archive.sources.base!.url).toBe('pmtiles://https://a.example.com/x.pmtiles')
  })

  it('never passes markup of the credit on to the map', () => {
    const style = styleOf(source({ attribution: '<img src=x onerror=alert(1)>© Example' }), false) as MapStyle
    expect(style.sources.base!.attribution).toBe('© Example')
  })
})

describe('safeAttribution', () => {
  it('keeps web links and drops everything else', () => {
    expect(safeAttribution('© <a href="https://osm.org" onclick="x()">OSM</a>')).toBe(
      '© <a href="https://osm.org/" target="_blank" rel="noopener noreferrer">OSM</a>'.replace('osm.org/', 'osm.org'),
    )
    expect(safeAttribution('<a href="javascript:x()">a</a><script>b</script><b>c</b>')).toBe('ac')
  })
})
