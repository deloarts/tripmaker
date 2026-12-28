import { describe, expect, it } from 'vitest'

import { itemRequest, legRequest } from '@/features/trips/requests'

import { item, leg } from './tripFixtures'

describe('requests', () => {
  it('sends the values of a leg back only when somebody typed them', () => {
    expect(legRequest(leg('a', 'b', { source: 'routed', distance_m: 5, duration_s: 6 }))).toMatchObject({
      distance_m: null,
      duration_s: null,
    })
    expect(legRequest(leg('a', 'b', { source: 'typed', distance_m: 5, duration_s: 6 }))).toMatchObject({
      distance_m: 5,
      duration_s: 6,
    })
  })

  it('names documents by their id and leaves the original item alone', () => {
    const original = item('hike', { documents: [{ id: 'd1' }] as never, details: { guests: 2 } })
    const request = itemRequest(original)
    request.details.guests = 3
    expect(request.document_ids).toEqual(['d1'])
    expect(original.details.guests).toBe(2)
  })
})
