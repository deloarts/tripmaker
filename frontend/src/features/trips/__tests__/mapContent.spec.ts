import { describe, expect, it } from 'vitest'

import {
  cornerIndex,
  cornerMarkers,
  foundIndex,
  foundMarkers,
  itemAreas,
  itemMarkers,
  legLines,
  pointsAt,
  stopMarkers,
} from '@/features/trips/mapContent'
import type { FoundPlace } from '@/features/trips/types'

import { item, leg, stop } from './tripFixtures'

const place = stop('x').place

describe('what the map shows of a trip', () => {
  it('numbers the stops', () => {
    expect(stopMarkers([stop('Oslo'), stop('Bergen')]).map((m) => m.text)).toEqual(['1', '2'])
  })

  it('draws an area instead of a pin once it has a size', () => {
    const items = [
      item('drawn', { kind: 'area', place, details: { shape: [[1, 1], [2, 1], [2, 2]] } }),
      item('round', { kind: 'area', place, details: { radius_m: 500 } }),
      item('no size', { kind: 'area', place }),
      item('no place'),
    ]
    expect(itemAreas(items).map((a) => [a.id, a.corners.length])).toEqual([['drawn', 3], ['round', 64]])
    expect(itemMarkers(items).map((m) => m.id)).toEqual(['no size'])
  })

  it('leaves out a hidden location, but not the other end of the ride', () => {
    const flight = item('flight', { kind: 'transport', place: { ...place, hidden: true }, end_place: place })
    expect(itemMarkers([flight]).map((m) => m.id)).toEqual(['end-flight'])
    expect(itemAreas([item('area', { kind: 'area', place: { ...place, hidden: true }, details: { radius_m: 500 } })])).toEqual([])
  })

  it('dashes every leg that follows no computed road', () => {
    const lines = legLines([leg('a', 'b', { source: 'routed' }), leg('b', 'c'), leg('c', 'd', { source: 'typed' })])
    expect(lines.map((l) => l.dashed)).toEqual([false, true, true])
  })

  it('reads the position of a found place and a corner back from its pin', () => {
    const found = foundMarkers([place, place] as unknown as FoundPlace[])
    const corners = cornerMarkers([[10, 60], [11, 61]])
    expect(found.map((pin) => foundIndex(pin.id))).toEqual([0, 1])
    expect(corners.map((pin) => cornerIndex(pin.id))).toEqual([0, 1])
    expect([foundIndex(corners[0]!.id), cornerIndex('picked')]).toEqual([null, null])
  })

  it('knows where a stop, an item and a leg are, and leaves out what is hidden', () => {
    const items = [
      item('ride', { place: { ...place, hidden: true }, end_place: { ...place, lat: 61 } }),
      item('area', { kind: 'area', place, details: { shape: [[1, 2], [3, 4], [5, 6]] } }),
    ]
    const whole = { stops: [stop('Oslo')], items, legs: [leg('a', 'b')] }
    expect(pointsAt(whole, 'Oslo')).toMatchObject([{ lat: 60, lon: 10 }])
    expect(pointsAt(whole, 'ride')).toMatchObject([{ lat: 61 }])
    expect(pointsAt(whole, 'area')[0]).toEqual({ lat: 2, lon: 1 })
    expect(pointsAt(whole, 'a-b')).toHaveLength(2)
    expect(pointsAt(whole, 'gone')).toEqual([])
  })
})
