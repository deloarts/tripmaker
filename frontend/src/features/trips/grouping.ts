/** Which heading of the trips page a trip goes under, and which trip comes next. */
import { isoDate } from '@/core/utils/calendarDates'
import type { TripSummary } from '@/features/trips/types'

export type TripGroup = 'upcoming' | 'ideas' | 'past' | 'archived'

export function groupOf(trip: TripSummary, today = isoDate(new Date())): TripGroup {
  if (trip.archived) return 'archived'
  if (trip.status === 'done' || (trip.last_day && trip.last_day < today)) return 'past'
  // A dated trip shows with its dates even while it is still called an idea.
  return trip.first_day ? 'upcoming' : 'ideas'
}

export function groupTrips(trips: readonly TripSummary[], today?: string): Record<TripGroup, TripSummary[]> {
  const groups: Record<TripGroup, TripSummary[]> = { upcoming: [], ideas: [], past: [], archived: [] }
  for (const trip of trips) groups[groupOf(trip, today)].push(trip)
  const first = (trip: TripSummary) => trip.first_day ?? ''
  groups.upcoming.sort((a, b) => first(a).localeCompare(first(b)))
  groups.past.sort((a, b) => first(b).localeCompare(first(a)))
  groups.ideas.sort((a, b) => a.title.localeCompare(b.title))
  return groups
}
