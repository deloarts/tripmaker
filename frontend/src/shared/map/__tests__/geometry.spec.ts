import { describe, expect, it } from 'vitest'

import { boundsOf, centreOf, circle, wrapLon } from '../geometry'

describe('geometry', () => {
  it('finds the box and the middle of points', () => {
    expect(boundsOf([{ lat: 1, lon: 5 }, { lat: 3, lon: -2 }])).toEqual([-2, 1, 5, 3])
    expect(boundsOf([])).toBeNull()
    expect(centreOf([[0, 0], [4, 0], [4, 2], [0, 2]])).toEqual({ lon: 2, lat: 1 })
  })

  it('draws a circle that is as wide in degrees as its latitude needs', () => {
    const [west, south, east, north] = boundsOf(circle({ lat: 60, lon: 10 }, 1000).map(([lon, lat]) => ({ lon: lon!, lat: lat! })))!
    expect(north - south).toBeCloseTo(0.018, 3)
    // A degree of longitude is half as long at 60 degrees north.
    expect((east - west) / (north - south)).toBeCloseTo(2, 1)
  })

  it('brings a longitude back after panning around the world', () => {
    expect([190, -190, 10, 540].map(wrapLon)).toEqual([-170, 170, 10, -180])
  })
})
