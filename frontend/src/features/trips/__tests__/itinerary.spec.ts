import { describe, expect, it } from 'vitest'

import { dayCount, ideas, itinerary, slotFor, totals } from '@/features/trips/itinerary'

import { item, leg, stop, trip } from './tripFixtures'

const planned = trip({
  first_day: '2027-06-01',
  last_day: '2027-06-03',
  stops: [
    stop('Oslo', { nights: 2, arrives_on: '2027-06-01', departs_on: '2027-06-03' }),
    stop('Bergen', { nights: 0, arrives_on: '2027-06-03', departs_on: '2027-06-03' }),
  ],
  legs: [leg('Oslo', 'Bergen')],
  items: [
    item('hotel', { kind: 'stay', start_date: '2027-06-01', end_date: '2027-06-03' }),
    item('museum', { start_date: '2027-06-02', start_time: '09:00:00' }),
    item('lunch', { start_date: '2027-06-02' }),
    item('someday'),
  ],
})

describe('itinerary', () => {
  it('orders each day, with a usual time for what has none', () => {
    const days = itinerary(planned)
    expect(days.map((d) => [d.number, d.entries.map((e) => e.key)])).toEqual([
      [1, ['item-hotel']],
      [2, ['item-museum', 'item-lunch']],
      [3, ['end-hotel']],
    ])
  })

  it('keeps travel apart from the days, and most days have none', () => {
    const days = itinerary(planned)
    expect(days.map((d) => d.travel.map((way) => way.leg.id))).toEqual([[], [], ['Oslo-Bergen']])
    expect(days.map((d) => d.stop?.id)).toEqual(['Oslo', 'Oslo', 'Bergen'])
  })

  it('numbers the days of a trip without dates', () => {
    const days = itinerary(trip({ stops: [stop('Rome', { nights: 2 }), stop('Naples')], legs: [leg('Rome', 'Naples')] }))
    expect(days.map((d) => [d.number, d.date, d.stop?.id])).toEqual([
      [1, null, 'Rome'],
      [2, null, 'Rome'],
      [3, null, 'Naples'],
      [4, null, 'Naples'],
    ])
  })

  it('puts travel through the night before the day after, and marks days between two stops', () => {
    const days = itinerary(trip({ stops: [stop('Kiel', { nights: 0 }), stop('Bergen', { nights: 0 })], legs: [leg('Kiel', 'Bergen', { days: 2 })] }))
    expect(days.map((d) => [d.stop?.id ?? null, d.underway])).toEqual([['Kiel', false], [null, true], ['Bergen', false]])
    expect(days.map((d) => d.travel.length)).toEqual([0, 1, 0])
  })

  it('counts the days from the dates or else from the nights', () => {
    expect(dayCount({ first_day: '2027-03-27', last_day: '2027-03-29', nights: 0, stops: [] })).toBe(3)
    expect(dayCount({ first_day: null, last_day: null, nights: 2, stops: ['Rome'] })).toBe(3)
    expect(dayCount({ first_day: null, last_day: null, nights: 0, stops: [] })).toBe(0)
  })

  it('finds the place of a new stop for a day', () => {
    const dated = { ...planned, start_date: '2027-06-01' }
    expect(slotFor('2027-06-03', dated)).toEqual({ position: 2, arrival_date: null })
    expect(slotFor('2027-06-05', dated)).toEqual({ position: 2, arrival_date: '2027-06-05' })
    expect(slotFor('2027-06-01', { stops: [], start_date: '2027-06-01' })).toEqual({ position: 0, arrival_date: null })
  })

  it('names where each night is spent', () => {
    expect(itinerary(planned).map((d) => d.night?.id ?? null)).toEqual(['Oslo', 'Oslo', null])
  })

  it('has no days without dates and stops at a mistyped year', () => {
    expect(itinerary(trip())).toEqual([])
    expect(itinerary(trip({ first_day: '2027-01-01', last_day: '2199-01-01' }))).toHaveLength(400)
  })

  it('keeps undated items as ideas and adds up the legs', () => {
    expect(ideas(planned.items).map((i) => i.id)).toEqual(['someday'])
    expect(totals([leg('a', 'b', { duration_s: 60 }), leg('b', 'c', { distance_m: null })])).toEqual({
      distance: 1000,
      duration: 60,
    })
  })
})
