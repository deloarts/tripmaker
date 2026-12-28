import { describe, expect, it } from 'vitest'

import { withEntryAt } from '@/features/trips/dayOrder'
import { itinerary, plannedOn } from '@/features/trips/itinerary'
import { transferLines } from '@/features/trips/mapContent'
import type { Item } from '@/features/trips/types'

import { item, stop, trip } from './tripFixtures'

const at = (name: string, lat: number, lon: number) => ({ ...stop(name).place, name, lat, lon })
const vienna = { ...at('VIE', 48.1, 16.57), hidden: true }
const rennes = at('RNS', 48.07, -1.73)
const dinard = stop('Dinard', { place: at('Dinard', 48.63, -2.06), nights: 2, arrives_on: '2027-05-17', departs_on: '2027-05-19' })
const [first, last] = ['2027-05-17', '2027-05-19']
const flight = (id: string, day: string, values: Partial<Item>) => item(id, { kind: 'transport', subtype: 'flight', start_date: day, end_date: day, ...values })
const there = flight('there', first, { place: vienna, end_place: rennes, start_time: '09:30:00', end_time: '13:55:00' })
const back = flight('back', last, { place: rennes, end_place: vienna, start_time: '14:25:00' })
const car = item('car', { kind: 'rental', place: rennes, start_date: first, start_time: '14:00:00', end_date: last, end_time: '13:00:00' })
const hotel = item('hotel', { kind: 'stay', place: dinard.place, start_date: first, start_time: '16:00:00', end_date: last })
const visit = (id: string, day: string, values: Partial<Item> = {}) => item(id, { place: at(id, 48.45, -2.05), start_date: day, ...values })

const daysOf = (items: Item[]) => itinerary(trip({ first_day: first, last_day: last, stops: [dinard], items }))
const order = (items: Item[], number: number) => plannedOn(daysOf(items)[number - 1]!).map((entry) => entry.key)

describe('the order of a day', () => {
  it('visits a town after landing and picking up the car', () => {
    const items = [visit('Dinan', first), visit('Fort', first), hotel, car, there]
    expect(order(items, 1)).toEqual(['item-there', 'item-car', 'item-Dinan', 'item-Fort', 'item-hotel'])
  })

  it('visits it before returning the car and leaving', () => {
    const early = [{ ...back, start_time: '10:00:00' }, { ...car, end_time: '09:00:00' }]
    expect(order([...early, visit('Dinan', last), hotel], 3)).toEqual(['end-hotel', 'item-Dinan', 'end-car', 'item-back'])
  })

  it('keeps what was dragged and lets the rest join it', () => {
    const dragged = [visit('Dinan', first, { day_position: 2 }), { ...hotel, day_position: 1 }, { ...there, day_position: 0 }]
    expect(order(dragged, 1)).toEqual(['item-there', 'item-hotel', 'item-Dinan'])
    expect(order([...dragged, car], 1)).toEqual(['item-there', 'item-car', 'item-hotel', 'item-Dinan'])
  })

  it('never puts a later time before an earlier one', () => {
    expect(order([{ ...hotel, day_position: 0 }, visit('Dinan', first, { day_position: 1 }), { ...there, day_position: 2 }], 1)).toEqual(['item-there', 'item-Dinan', 'item-hotel'])
    const entries = plannedOn(daysOf([there, car, visit('Dinan', first)])[0]!)
    expect(withEntryAt(entries, entries[1]!, 0)).toBeNull()
    expect(withEntryAt(entries, entries[2]!, 0)?.map((entry) => entry.key)).toEqual(['item-Dinan', 'item-there', 'item-car'])
  })
})

describe('the way from the airport on the map', () => {
  it('is drawn for every day, and through the visits on the shown one', () => {
    const days = daysOf([there, car, visit('Dinan', first)])
    expect(transferLines(days, null).map((line) => line.points)).toEqual([[[-1.73, 48.07], [-2.06, 48.63]]])
    expect(transferLines(days, 1)).toHaveLength(2)
    expect(transferLines(days, 1, true)).toEqual([])
  })
})
