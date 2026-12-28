/** The dialogs of the planner: which one is open and what it is about. */
import { reactive, ref, shallowRef } from 'vue'

import { newBooking, returnRide, type BookingKind } from '@/features/trips/bookings'
import { BOOKABLE, kindOfCategory } from '@/features/trips/kinds'
import { emptyBooking, emptyItem, itemRequest, placeRequest } from '@/features/trips/requests'
import { useTripStore } from '@/features/trips/tripStore'
import type { FoundPlace, Item, ItemRequest, Leg, PlaceRequest, Stop } from '@/features/trips/types'
import { nearStop } from '@/features/trips/visits'

export function usePlannerDialogs() {
  const store = useTripStore()
  const open = reactive({
    trip: false,
    stop: false,
    leg: false,
    item: false,
    people: false,
    shares: false,
    duplicate: false,
    offline: false,
  })
  const editedStop = shallowRef<Stop | null>(null)
  /** The day a new stop is for, null for the end of the trip. */
  const stopDay = ref<string | null>(null)
  /** The stay a new stop is for, which gives its nights and where to search. */
  const stopStay = shallowRef<Item | null>(null)
  const editedLeg = shallowRef<Leg | null>(null)
  const editedItem = shallowRef<Item | null>(null)
  /** The form of the item dialog. It outlives the dialog, which closes while somebody picks on the map. */
  const itemForm = ref<ItemRequest | null>(null)
  /** The dialog was opened to book one kind of thing. */
  const fixedKind = ref(false)

  function openStop(stop: Stop | null, day: string | null = null, stay: Item | null = null) {
    editedStop.value = stop
    stopDay.value = day
    stopStay.value = stay
    open.stop = true
  }

  const openStopFor = (stay: Item) => openStop(null, stay.start_date, stay)

  function openLeg(leg: Leg) {
    editedLeg.value = leg
    open.leg = true
  }

  function openItem(item: Item) {
    editedItem.value = item
    itemForm.value = itemRequest(item)
    open.item = true
  }

  function newItem(values: Partial<ItemRequest> & { kind?: ItemRequest['kind'] } = {}) {
    const kind = values.kind ?? 'activity'
    editedItem.value = null
    fixedKind.value = false
    itemForm.value = emptyItem(kind, { ...values, booking: BOOKABLE.includes(kind) ? emptyBooking() : null })
    open.item = true
  }

  function openBooking(form: ItemRequest) {
    editedItem.value = null
    fixedKind.value = true
    itemForm.value = form
    open.item = true
  }

  /** Books something, at a place such as a hotel found by its name when there is one. */
  function book(kind: BookingKind, place: PlaceRequest | null = null) {
    const { trip } = store
    if (!trip) return
    openBooking(newBooking(kind, trip, place && { place, stopId: nearStop(trip.stops, place) }))
  }

  function bookReturn(item: Item) {
    if (store.trip) openBooking(returnRide(item, store.trip))
  }

  /** Plans a found place at a stop, with the dates of the stop when one sleeps there. */
  function addFound(place: FoundPlace, stop_id: string | null) {
    if (!store.canEdit) return
    const { kind, subtype } = kindOfCategory(place.category)
    const stop = store.trip?.stops.find((s) => s.id === stop_id)
    const dates = stop && {
      start_date: stop.arrives_on,
      end_date: stop.departs_on !== stop.arrives_on ? stop.departs_on : null,
    }
    newItem({
      kind,
      subtype,
      title: place.name,
      stop_id,
      place: placeRequest(place),
      url: place.website,
      ...(kind === 'stay' ? dates : {}),
    })
  }

  return {
    open,
    editedStop,
    stopDay,
    stopStay,
    editedLeg,
    editedItem,
    itemForm,
    fixedKind,
    openStop,
    openStopFor,
    openLeg,
    openItem,
    newItem,
    book,
    bookReturn,
    addFound,
  }
}
