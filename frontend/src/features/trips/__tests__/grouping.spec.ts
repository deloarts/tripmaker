import { describe, expect, it } from 'vitest'

import { groupTrips } from '@/features/trips/grouping'
import type { TripSummary } from '@/features/trips/types'

const summary = (title: string, values: Partial<TripSummary> = {}) =>
  ({ title, status: 'idea', archived: false, first_day: null, last_day: null, ...values }) as TripSummary

describe('groupTrips', () => {
  it('sorts trips under upcoming, ideas, past and archived', () => {
    const groups = groupTrips(
      [
        summary('later', { first_day: '2027-08-01', last_day: '2027-08-05' }),
        summary('now', { first_day: '2027-05-30', last_day: '2027-06-01' }),
        summary('b'),
        summary('a'),
        summary('over', { first_day: '2027-05-01', last_day: '2027-05-31' }),
        summary('done', { status: 'done', first_day: '2027-05-20', last_day: '2027-06-09' }),
        summary('put away', { archived: true, first_day: '2027-09-01' }),
      ],
      '2027-06-01',
    )
    const titles = Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.map((x) => x.title)]))
    expect(titles).toEqual({
      upcoming: ['now', 'later'],
      ideas: ['a', 'b'],
      past: ['done', 'over'],
      archived: ['put away'],
    })
  })
})
