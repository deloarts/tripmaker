import { describe, expect, it } from 'vitest'

import { ideas, itinerary } from '@/features/trips/itinerary'
import { stopMarkers, transferLines, visitLinks } from '@/features/trips/mapContent'
import { nearStop, openVisitsAt, roundOf, visitsOf, visitTimes, withVisitAt } from '@/features/trips/visits'

import { item, leg, stop, trip } from './tripFixtures'

const at = (name: string, lat: number, lon: number) => ({ ...stop(name).place, name, lat, lon })
const dinard = stop('Dinard', { place: at('Dinard', 48.63, -2.06), nights: 2, arrives_on: '2027-05-17', departs_on: '2027-05-19' })
const paimpol = stop('Paimpol', { place: at('Paimpol', 48.78, -3.05), nights: 2, arrives_on: '2027-05-19', departs_on: '2027-05-21' })
const visit = (id: string, day: string, lat: number, lon: number, values = {}) => item(id, { place: at(id, lat, lon), start_date: day, ...values })
const treguier = visit('Tréguier', '2027-05-20', 48.785, -3.23)
const perros = visit('Perros', '2027-05-20', 48.815, -3.44)
const planned = (items: ReturnType<typeof item>[], values = {}) =>
  trip({ first_day: '2027-05-17', last_day: '2027-05-21', stops: [dinard, paimpol], legs: [leg('Dinard', 'Paimpol')], items, ...values })
const dayOf = (t: ReturnType<typeof trip>, number: number) => itinerary(t)[number - 1]!
const ways = (t: ReturnType<typeof trip>, number: number) =>
  dayOf(t, number).entries.flatMap((entry) => (entry.type === 'transfer' ? [`${entry.from.name}>${entry.to.name}`] : [entry.item.id]))

describe('the visits of a day', () => {
  it('leads from the base through every visit and back', () => {
    expect(ways(planned([treguier, perros]), 4)).toEqual(['Paimpol>Tréguier', 'Tréguier', 'Tréguier>Perros', 'Perros', 'Perros>Paimpol'])
  })

  it('passes the visits of a day of travel on the way to the next base', () => {
    expect(ways(planned([visit('Fréhel', '2027-05-19', 48.68, -2.32)]), 3)).toEqual(['Dinard>Fréhel', 'Fréhel', 'Fréhel>Paimpol'])
  })

  it('puts a visit at the end of a train ride it is close to', () => {
    const train = { legs: [leg('Dinard', 'Paimpol', { mode: 'train' as const })] }
    expect(ways(planned([visit('Tréguier', '2027-05-19', 48.785, -3.23)], train), 3)).toEqual(['Paimpol>Tréguier', 'Tréguier', 'Tréguier>Paimpol'])
    expect(ways(planned([visit('Malo', '2027-05-19', 48.65, -2.0)], train), 3)).toEqual(['Dinard>Malo', 'Malo', 'Malo>Dinard'])
  })

  it('goes from the airport to a visit and only then to the base', () => {
    const rennes = at('RNS', 48.07, -1.73)
    const flight = item('flight', { kind: 'transport', subtype: 'flight', end_place: rennes, place: at('VIE', 48.1, 16.57), start_date: '2027-05-17', end_date: '2027-05-17', start_time: '09:30:00' })
    expect(ways(planned([flight, visit('Malo', '2027-05-17', 48.65, -2.0)]), 1)).toEqual(['flight', 'RNS>Malo', 'Malo', 'Malo>Dinard'])
  })

  it('keeps a visit without a time between its timed neighbours', () => {
    const untimed = { start_time: null }
    expect(visitTimes([untimed, { start_time: '09:00:00' }, untimed, { start_time: '15:00:00' }, untimed])).toEqual(['09:00:00', '09:00:00', '12:00', '15:00:00', '15:00:00'])
  })

  it('moves a visit unless two times would contradict each other', () => {
    const [a, b, c] = [item('a', { start_time: '10:00:00' }), item('b'), item('c', { start_time: '15:00:00' })]
    expect(withVisitAt([a, b, c], b, 0)?.map((v) => v.id)).toEqual(['b', 'a', 'c'])
    expect(withVisitAt([a, b, c], c, 0)).toBeNull()
    expect(withVisitAt([a, b, c], a, 0)).toBeNull()
    expect(withVisitAt([a], item('new'), 1)?.map((v) => v.id)).toEqual(['a', 'new'])
  })

  it('keeps a visit for any day at its base and not among the ideas', () => {
    const sometime = item('Beach', { kind: 'activity', stop_id: 'Paimpol' })
    const idea = item('Museum', { kind: 'activity' })
    const note = item('Note', { kind: 'note', stop_id: 'Paimpol' })
    const items = [sometime, idea, note, treguier]
    expect(openVisitsAt(items, 'Paimpol').map((v) => v.id)).toEqual(['Beach'])
    expect(ideas(items).map((v) => v.id)).toEqual(['Museum', 'Note'])
  })

  it('names the points of the round to compute, walking a short one', () => {
    const day = dayOf(planned([treguier, perros]), 4)
    expect(visitsOf(day.entries).map((v) => v.id)).toEqual(['Tréguier', 'Perros'])
    expect(roundOf(day)).toMatchObject({ mode: 'drive', points: { length: 4 } })
    expect(roundOf(dayOf(planned([visit('Harbour', '2027-05-20', 48.785, -3.04)]), 4))?.mode).toBe('walk')
    expect(roundOf(dayOf(planned([]), 4))).toBeNull()
  })

  it('shows the ways of the visits on the map for the chosen day only', () => {
    const days = itinerary(planned([treguier]))
    expect(transferLines(days, null)).toEqual([])
    expect(transferLines(days, 4)).toHaveLength(2)
  })

  it('links every visit to its base, except those whose ways are drawn', () => {
    const linked = [{ ...treguier, stop_id: 'Paimpol' }, item('Beach', { kind: 'activity', stop_id: 'Paimpol', place: at('Beach', 48.8, -3) }), perros]
    const t = planned(linked)
    expect(visitLinks(t.stops, t.items).map((line) => line.id)).toEqual(['Tréguier', 'Beach'])
    expect(visitLinks(t.stops, t.items, dayOf(t, 4)).map((line) => line.id)).toEqual(['Beach'])
  })

  it('shows a stop without a night as passed and gives it no number', () => {
    const lamballe = stop('Lamballe', { nights: 0, arrives_on: '2027-05-19', departs_on: '2027-05-19' })
    const t = planned([], { stops: [dinard, lamballe, paimpol], legs: [leg('Dinard', 'Lamballe'), leg('Lamballe', 'Paimpol')] })
    expect(dayOf(t, 3).passing.map((s) => s.id)).toEqual(['Lamballe'])
    expect(stopMarkers(t.stops).map((m) => m.text)).toEqual(['1', undefined, '2'])
  })

  it('finds the closest stop within a day trip', () => {
    const stops = [dinard, paimpol]
    expect(nearStop(stops, { lat: 48.785, lon: -3.23 })).toBe('Paimpol')
    expect(nearStop(stops, { lat: 48.65, lon: -2.0 })).toBe('Dinard')
    expect(nearStop(stops, { lat: 47, lon: 2 })).toBeNull()
  })
})
