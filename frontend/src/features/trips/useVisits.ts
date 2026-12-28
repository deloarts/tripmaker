/** Adding visits to the days of the open trip and moving everything planned around. */
import { addDays, daysBetween } from '@/core/utils/calendarDates'
import { addItem, orderDay, updateItem } from '@/features/trips/api/trips'
import { withEntryAt } from '@/features/trips/dayOrder'
import { plannedOn, type Day, type ItemEntry } from '@/features/trips/itinerary'
import { emptyItem, itemRequest } from '@/features/trips/requests'
import { useTripChanges, useTripStore } from '@/features/trips/tripStore'
import type { Item, PlaceRequest } from '@/features/trips/types'
import { baseOf } from '@/features/trips/visits'

export function useVisits() {
  const store = useTripStore()
  const change = useTripChanges()

  /** Adds the place as a visit and answers its id. Without a day it is for any day at the stop, and without both an idea. */
  async function add(place: PlaceRequest, day: Day | null, stopId: string | null): Promise<string | null> {
    const body = emptyItem('activity', {
      title: place.name,
      subtype: 'other',
      place,
      start_date: day?.date ?? null,
      stop_id: (day && baseOf(day)?.id) ?? stopId,
    })
    let known = new Set<string>()
    const trip = await change((id, version) => {
      known = new Set(store.trip?.items.map((item) => item.id))
      return addItem(id, version, body)
    })
    return trip?.items.find((item) => !known.has(item.id))?.id ?? null
  }

  /**
   * Moves an entry to a position of its day. A visit also goes to another day,
   * or to its first. Answers false when its time does not allow the position.
   */
  async function move(entry: ItemEntry, day: Day, index: number): Promise<boolean> {
    const { date } = day
    if (!date) return true
    const item = entry.item as Item
    const entries = plannedOn(day)
    const order = withEntryAt(entries, entry, index)
    const stays = entries.some((other) => other.key === entry.key)
    if (stays && !order) return entries[index]?.key === entry.key
    if (!stays) {
      const days = item.start_date ? daysBetween(item.start_date, date) : 0
      const body = {
        ...itemRequest(item),
        start_date: date,
        end_date: item.end_date && addDays(item.end_date, days),
        stop_id: baseOf(day)?.id ?? item.stop_id,
      }
      if (!(await change((id, version) => updateItem(id, version, item.id, body)))) return true
    }
    // On another day a visit whose time contradicts the position goes where its time belongs.
    if (order && order.length > 1) {
      const body = order.map((other) => ({ item_id: other.item.id, end: other.end }))
      await change((id, version) => orderDay(id, version, date, body))
    }
    return true
  }

  return { add, move }
}
