import { describe, expect, it } from 'vitest'

import { momentTitle } from '@/features/trips/format'
import { itinerary } from '@/features/trips/itinerary'

import { item, leg, stop, trip } from './tripFixtures'

const at = (name: string, lat: number, lon: number) => ({ ...stop(name).place, name, lat, lon })
const vienna = at('VIE', 48.1, 16.57)
const rennes = at('RNS', 48.07, -1.73)
const dinard = stop('Dinard', { place: at('Dinard', 48.63, -2.06), nights: 2, arrives_on: '2027-05-17', departs_on: '2027-05-19' })
const flight = (id: string, day: string, values = {}) =>
  item(id, { kind: 'transport', subtype: 'flight', start_date: day, end_date: day, ...values })
const planned = (items: ReturnType<typeof item>[], values = {}) =>
  trip({ first_day: '2027-05-17', last_day: '2027-05-19', stops: [dinard], items, ...values })
const ways = (t: ReturnType<typeof trip>) =>
  itinerary(t).map((d) => d.entries.map((e) => (e.type === 'transfer' ? `${e.from.name}>${e.to.name}` : e.item.id)))

describe('rides in the days', () => {
  it('adds the way from the airport to the stop and back', () => {
    const there = flight('there', '2027-05-17', { place: vienna, end_place: rennes })
    const back = flight('back', '2027-05-19', { place: rennes, end_place: vienna })
    expect(ways(planned([there, back]))).toEqual([['there', 'RNS>Dinard'], [], ['Dinard>RNS', 'back']])
  })

  it('leaves the airport after picking up the car and returns it before the flight', () => {
    const there = flight('there', '2027-05-17', { place: vienna, end_place: rennes, start_time: '09:30', end_time: '13:55' })
    const back = flight('back', '2027-05-19', { place: rennes, end_place: vienna, start_time: '14:25' })
    const car = item('car', { kind: 'rental', place: rennes, start_date: '2027-05-17', start_time: '14:00', end_date: '2027-05-19', end_time: '13:00' })
    expect(ways(planned([there, back, car]))).toEqual([['there', 'car', 'RNS>Dinard'], [], ['Dinard>RNS', 'car', 'back']])
  })

  it('takes the only location of the first ride for where it arrives', () => {
    expect(ways(planned([flight('there', '2027-05-17', { place: rennes })]))[0]).toEqual(['there', 'RNS>Dinard'])
  })

  it('adds nothing for a cancelled ride or when a leg already goes on from there', () => {
    const cancelled = flight('x', '2027-05-17', { place: vienna, end_place: rennes, booking: { status: 'cancelled' } })
    expect(ways(planned([cancelled]))[0]).toEqual(['x'])
    const airport = stop('Airport', { place: rennes, nights: 0, arrives_on: '2027-05-17', departs_on: '2027-05-17' })
    const there = flight('there', '2027-05-17', { place: vienna, end_place: rennes })
    expect(ways(planned([there], { stops: [airport, dinard], legs: [leg('Airport', 'Dinard')] }))[0]).toEqual(['there'])
  })

  it('shows a ticket with its leg instead of twice', () => {
    const wien = stop('Wien', { place: vienna, nights: 0, arrives_on: '2027-05-17', departs_on: '2027-05-17' })
    const there = flight('there', '2027-05-17', { place: vienna, end_place: rennes })
    const [day] = itinerary(planned([there], { stops: [wien, dinard], legs: [leg('Wien', 'Dinard', { mode: 'flight' })] }))
    expect(day?.travel[0]?.ticket?.id).toBe('there')
    expect(day?.entries).toEqual([])
  })

  it('says what happens on the day instead of naming the rental company', () => {
    const car = item('car', { kind: 'rental', subtype: 'car', title: 'Car | X', start_date: '2027-05-17', end_date: '2027-05-19' })
    expect([momentTitle(car, false), momentTitle(car, true)]).toEqual(['Rental car: Pick-up', 'Rental car: Return'])
    const hotel = item('Eden', { kind: 'stay', start_date: '2027-05-17', end_date: '2027-05-19' })
    expect([momentTitle(hotel, false), momentTitle(hotel, true)]).toEqual(['Eden: Check-in', 'Eden: Check-out'])
    expect(momentTitle(item('Museum', { start_date: '2027-05-17' }), false)).toBe('Museum')
  })

  it('names the bed on every night', () => {
    const hotel = item('hotel', { kind: 'stay', start_date: '2027-05-17', end_date: '2027-05-19' })
    expect(itinerary(planned([hotel])).map((d) => d.stays.length)).toEqual([1, 1, 0])
  })
})
