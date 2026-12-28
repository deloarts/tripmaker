import { describe, expect, it } from 'vitest'

import {
  daysUntil,
  formatDistance,
  formatDuration,
  formatMoney,
  fromUnit,
  toUnit,
} from '@/features/trips/format'

describe('trip formats', () => {
  it('writes distances in the unit of the trip', () => {
    expect(formatDistance(1500, 'km')).toBe('1.5 km')
    expect(formatDistance(462_873, 'km')).toBe('463 km')
    expect(formatDistance(16_093.44, 'mi')).toBe('10 mi')
    expect(formatDistance(null, 'km')).toBe('-')
  })

  it('converts a typed distance there and back', () => {
    expect(toUnit(fromUnit(12.5, 'mi'), 'mi')).toBeCloseTo(12.5, 2)
  })

  it('writes durations without empty parts', () => {
    expect([null, 1500, 7200, 24_600].map(formatDuration)).toEqual(['', '25 min', '2 h', '6 h 50 min'])
  })

  it('writes an amount even when nobody knows the currency', () => {
    expect(formatMoney('120.5', 'EUR')).toBe('€120.50')
    expect(formatMoney('5', '??')).toBe('5.00 ??')
  })

  it('counts whole days across a change to summer time', () => {
    expect(daysUntil('2027-03-29', '2027-03-27')).toBe(2)
    expect(daysUntil('2027-03-26', '2027-03-27')).toBe(-1)
  })
})
