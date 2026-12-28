/**
 * Saves the form of an item with what comes along: a stay can bring its own
 * stop or move the one it is at, and a ticket can become the way of a leg.
 * Each is a change of its own, made one after the other.
 */
import { ref } from 'vue'

import { addItem, addStop, updateItem, updateLeg, updateStop } from '@/features/trips/api/trips'
import type { legForRide, newStopFor } from '@/features/trips/bookings'
import { legRequest, stopRequest } from '@/features/trips/requests'
import { useTripChanges, useTripStore } from '@/features/trips/tripStore'
import type { ItemRequest, PlaceRequest, Stop } from '@/features/trips/types'

export interface ItemSave {
  /** Null for a new item. */
  itemId: string | null
  body: ItemRequest
  /** The stop to add for the item, at `stopPlace`. */
  newStop: ReturnType<typeof newStopFor>
  /** The stop to move to `stopPlace`. */
  movedStop: Stop | null
  stopPlace: PlaceRequest | null
  /** The leg that is travelled with this ticket. */
  way: ReturnType<typeof legForRide>
  /** Called once the new stop is there, so a second try after an error adds no second one. */
  onStopAdded: (stopId: string | null) => void
}

export function useItemSave() {
  const store = useTripStore()
  const change = useTripChanges()
  const saving = ref(false)

  /** Answers the item's id, or null when it could not be saved. */
  async function save({ itemId, body, newStop, movedStop, stopPlace, way, onStopAdded }: ItemSave): Promise<string | null> {
    saving.value = true
    try {
      const before = new Set(store.trip?.items.map((item) => item.id))
      let stopId = body.stop_id
      if (newStop && stopPlace) {
        const known = new Set(store.trip?.stops.map((stop) => stop.id))
        const stop = { ...newStop, place: stopPlace, arrival_time: null, departure_time: null, note: '' }
        const grown = await change((id, version) => addStop(id, version, stop))
        if (!grown) return null
        stopId = grown.stops.find((s) => !known.has(s.id))?.id ?? null
        onStopAdded(stopId)
      }
      if (movedStop && stopPlace) {
        const stop = { ...stopRequest(movedStop), place: stopPlace }
        if (!(await change((id, version) => updateStop(id, version, movedStop.id, stop)))) return null
      }
      const item = { ...body, stop_id: stopId }
      const trip = await change((id, version) =>
        itemId ? updateItem(id, version, itemId, item) : addItem(id, version, item),
      )
      if (!trip) return null
      if (way) {
        const leg = { ...legRequest(way.leg), mode: way.mode, distance_m: null, duration_s: null }
        await change((id, version) => updateLeg(id, version, way.leg.id, leg))
      }
      return itemId ?? trip.items.find((i) => !before.has(i.id))?.id ?? ''
    } finally {
      saving.value = false
    }
  }

  return { saving, save }
}
