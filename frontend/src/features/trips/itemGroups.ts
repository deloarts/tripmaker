/** The items of a trip in the groups the Bookings and the Ideas tab show. */
import { i18n } from '@/core/i18n'
import { NO_DAY } from '@/features/trips/format'
import { ideas } from '@/features/trips/itinerary'
import { BOOKING_STATUSES } from '@/features/trips/kinds'
import type { Item, Stop } from '@/features/trips/types'

export interface ItemGroup {
  key: string
  title: string
  items: Item[]
}

/** What is booked or to be booked by its status, each group in the order of the days. */
export const bookingGroups = (items: readonly Item[]): ItemGroup[] =>
  BOOKING_STATUSES.map((status) => ({
    key: status,
    title: i18n.global.t(`trips.booking.status.${status}`),
    items: items
      .filter((item) => item.booking?.status === status)
      .sort((a, b) => (a.start_date ?? NO_DAY).localeCompare(b.start_date ?? NO_DAY)),
  })).filter((group) => group.items.length)

/** What has no day yet, by the stop it belongs to and last what belongs to none. */
export function ideaGroups(stops: readonly Stop[], items: readonly Item[]): ItemGroup[] {
  const open = ideas(items)
  return [
    ...stops.map((stop) => ({
      key: stop.id,
      title: stop.place.name,
      items: open.filter((item) => item.stop_id === stop.id),
    })),
    { key: 'trip', title: i18n.global.t('trips.ideas.withoutStop'), items: open.filter((item) => !item.stop_id) },
  ].filter((group) => group.items.length)
}
