import { describe, expect, it } from 'vitest'

import { featureOf, mergeMessages } from '@/core/i18n/messages'

describe('mergeMessages', () => {
  it('adds every module namespace next to the core ones', () => {
    const { messages, collisions } = mergeMessages(
      { common: { save: 'Save' } },
      { trips: { trips: { title: 'Trips' } }, bookings: { bookings: { title: 'Bookings' } } },
    )
    expect(messages).toEqual({
      common: { save: 'Save' },
      trips: { title: 'Trips' },
      bookings: { title: 'Bookings' },
    })
    expect(collisions).toEqual([])
  })

  it('reports a namespace two sources define and keeps the first', () => {
    const { messages, collisions } = mergeMessages(
      { common: { save: 'Save' } },
      { trips: { common: { save: 'Overwritten' } } },
    )
    expect(messages.common).toEqual({ save: 'Save' })
    expect(collisions).toEqual(['common (core and trips)'])
  })
})

describe('featureOf', () => {
  it('reads the feature folder out of a module path', () => {
    expect(featureOf('../../features/trip-planner/locales/en-GB.ts')).toBe('trip-planner')
  })
})
