import { describe, expect, it } from 'vitest'

import { isAtStop, legForRide, newBooking, newStopFor, nightsFor, returnRide, stopOfStay, stopToProlong } from '@/features/trips/bookings'
import { emptyItem } from '@/features/trips/requests'
import type { Hint } from '@/features/trips/types'

import { item, leg, stop, trip } from './tripFixtures'

const oslo = stop('Oslo', { nights: 2, arrives_on: '2027-06-01', departs_on: '2027-06-03' })
const bergen = stop('Bergen', { nights: 2, arrives_on: '2027-06-03', departs_on: '2027-06-05' })
const planned = trip({ first_day: '2027-06-01', last_day: '2027-06-05', stops: [oslo, bergen], legs: [leg('Oslo', 'Bergen')] })

describe('booking', () => {
  it('finds the stop of a stay by its dates', () => {
    expect(stopOfStay('2027-06-02', '2027-06-05', planned.stops)).toBe('Bergen')
    expect(stopOfStay('2027-06-02', null, planned.stops)).toBe('Oslo')
    expect(stopOfStay('2027-07-01', '2027-07-02', planned.stops)).toBeNull()
  })

  it('begins a hotel with the first nights that lack one', () => {
    const hints = [{ kind: 'night_without_stay', stop_id: 'Bergen', day: '2027-06-03', amount: 2 } as Hint]
    expect(newBooking('stay', { ...planned, hints })).toMatchObject({ stop_id: 'Bergen', start_date: '2027-06-03', end_date: '2027-06-05', booking: { status: 'booked' } })
  })

  it('books at a picked place, with the nights of the stop close to it', () => {
    const { place } = bergen
    const hints = [
      { kind: 'night_without_stay', stop_id: 'Oslo', day: '2027-06-01', amount: 2 },
      { kind: 'night_without_stay', stop_id: 'Bergen', day: '2027-06-03', amount: 2 },
    ] as Hint[]
    const open = { ...planned, hints }
    expect(newBooking('stay', open, { place, stopId: 'Bergen' })).toMatchObject({ place, stop_id: 'Bergen', start_date: '2027-06-03' })
    expect(newBooking('stay', { ...open, last_day: '2027-06-08' }, { place, stopId: null })).toMatchObject({ place, stop_id: null, start_date: '2027-06-05', end_date: '2027-06-06' })
    expect(newBooking('stay', open, { place, stopId: null })).toMatchObject({ place, start_date: null })
    expect(newBooking('transport', open, { place, stopId: 'Bergen' })).toMatchObject({ place: null, end_place: place })
    expect(newBooking('rental', open, { place, stopId: 'Bergen' })).toMatchObject({ place, stop_id: null })
  })

  it('fills in the first open night and the way back of a trip with an end', () => {
    const empty = trip({ start_date: '2027-06-01', end_date: '2027-06-08', first_day: '2027-06-01', last_day: '2027-06-08' })
    expect(newBooking('stay', empty)).toMatchObject({ start_date: '2027-06-01', end_date: '2027-06-02' })
    const hints = [{ kind: 'night_without_base', day: '2027-06-05', amount: 3 } as Hint]
    expect(newBooking('stay', { ...planned, end_date: '2027-06-08', last_day: '2027-06-08', hints })).toMatchObject({ start_date: '2027-06-05', stop_id: null })
    expect(newBooking('transport', empty)).toMatchObject({ start_date: '2027-06-01' })
    const there = item('there', { kind: 'transport', start_date: '2027-06-01' })
    expect(newBooking('transport', { ...empty, items: [there] })).toMatchObject({ start_date: '2027-06-08' })
    expect(newBooking('transport', { ...empty, end_date: null, items: [there] })).toMatchObject({ start_date: null })
  })

  it('gives a hotel a stop of its own where none is planned', () => {
    const stay = emptyItem('stay', { place: bergen.place, start_date: '2027-06-05', end_date: '2027-06-08' })
    expect(newStopFor(stay, planned)).toEqual({ position: 2, arrival_date: null, nights: 3 })
    expect(newStopFor({ ...stay, start_date: '2027-06-06' }, planned)).toMatchObject({ arrival_date: '2027-06-06', nights: 2 })
    expect(newStopFor({ ...stay, start_date: '2027-06-04' }, planned)).toBeNull()
    expect(newStopFor({ ...stay, stop_id: 'Bergen' }, planned)).toBeNull()
    // Before the first stop it would move all the others.
    expect(newStopFor({ ...stay, start_date: '2027-05-20', end_date: '2027-05-21' }, planned)).toBeNull()
    expect(stopToProlong(stay, planned.stops)).toBe('Bergen')
    expect(stopToProlong({ ...stay, start_date: '2027-06-07' }, planned.stops)).toBeNull()
  })

  it('knows whether a hotel is where its stop is', () => {
    const at = (lat: number) => ({ place: { ...bergen.place, lat: bergen.place.lat + lat } })
    expect(isAtStop(at(0.0001), bergen)).toBe(true)
    expect(isAtStop(at(0.01), bergen)).toBe(false)
    expect(isAtStop({ place: null }, bergen)).toBe(false)
  })

  it('turns a ride around without counting its price twice', () => {
    const { place } = oslo
    const there = item('there', { kind: 'transport', subtype: 'flight', place, end_place: bergen.place, start_date: '2027-06-01', booking: { price: '90', confirmation: 'X1' } as never })
    expect(returnRide(there, planned)).toMatchObject({ place: { name: 'Bergen' }, end_place: { name: 'Oslo' }, start_date: '2027-06-05', booking: { price: null, confirmation: 'X1' } })
  })

  it('offers a ticket for the leg of its day', () => {
    const ride = emptyItem('transport', { subtype: 'train', start_date: '2027-06-03', place: oslo.place, end_place: bergen.place })
    expect(legForRide(ride, planned)).toMatchObject({ mode: 'train', leg: { id: 'Oslo-Bergen' } })
    expect(legForRide({ ...ride, start_date: '2027-06-02' }, planned)).toBeNull()
  })

  it('knows the nights a stop needs for its stay', () => {
    expect(nightsFor(item('h', { start_date: '2027-06-01', end_date: '2027-06-04' }), oslo)).toBe(3)
    expect(nightsFor(item('h', { start_date: '2027-05-31', end_date: '2027-06-02' }), oslo)).toBeNull()
  })
})
