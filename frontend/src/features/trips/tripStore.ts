/**
 * The trip that is open. It is read and replaced as a whole: every change
 * sends the version it is based on and gets the trip under its next version.
 * Changes wait for each other, so two quick clicks never clash, and a change
 * somebody else made meanwhile brings their version in instead of losing it.
 */
import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'

import { errorCode, errorStatus } from '@/core/utils/errors'
import { getTrip } from '@/features/trips/api/trips'
import { offlineTrips } from '@/features/trips/offlineTrips'
import type { RoutedTrip, RouteProblem, Trip } from '@/features/trips/types'
import { useAppToast } from '@/core/composables/useAppToast'
import { onSignOut } from '@/core/stores/currentUserStore'
import { useI18n } from 'vue-i18n'

type Answer = Trip | RoutedTrip

export const useTripStore = defineStore('trip', () => {
  const trip = shallowRef<Trip | null>(null)
  /** Why there is no trip to show. */
  const missing = ref<'not_found' | 'failed' | null>(null)
  /** Whether the trip comes from the copy on this device, which cannot be changed. */
  const fromDevice = ref(false)
  /** How many changes are on their way. */
  const pending = ref(0)

  let openId = ''
  let queue: Promise<unknown> = Promise.resolve()

  const canEdit = computed(() => (trip.value?.role === 'editor' || isOwner.value) && !fromDevice.value)
  const isOwner = computed(() => trip.value?.role === 'owner' && !fromDevice.value)

  function adopt(next: Trip) {
    // An answer that was overtaken by a newer one is dropped.
    if (next.id !== openId || (trip.value && next.version < trip.value.version)) return
    trip.value = next
    fromDevice.value = false
    missing.value = null
    void offlineTrips.refresh(next)
  }

  async function reload(): Promise<void> {
    const id = openId
    try {
      adopt(await getTrip(id))
    } catch (error) {
      if (id !== openId) return
      if (errorStatus(error) === 404) {
        trip.value = null
        missing.value = 'not_found'
        // Whoever was removed from the trip keeps no copy of it either.
        void offlineTrips.drop(id)
        return
      }
      const copy = errorStatus(error) === null ? await offlineTrips.read(id) : null
      if (id !== openId) return
      if (copy) {
        trip.value = copy
        fromDevice.value = true
      } else if (!trip.value) {
        missing.value = 'failed'
      }
    }
  }

  async function open(id: string): Promise<void> {
    if (id !== openId) {
      openId = id
      trip.value = null
      fromDevice.value = false
    }
    missing.value = null
    await reload()
  }

  function close() {
    openId = ''
    trip.value = null
    missing.value = null
    fromDevice.value = false
  }

  /** A live event says the trip has reached `version`; null means anything may have changed. */
  async function heard(version: number | null) {
    await queue.catch(() => undefined)
    if (version === null || !trip.value || version > trip.value.version) await reload()
  }

  /**
   * Runs one change after those before it. It resolves to the trip, or
   * rejects with the request's error after a version clash was repaired.
   */
  function run(change: (id: string, version: number) => Promise<Answer>): Promise<{ trip: Trip; problem: RouteProblem | null }> {
    const id = openId
    pending.value++
    const result = queue.then(async () => {
      if (id !== openId || !trip.value) throw new Error('The trip is no longer open.')
      try {
        const answer = await change(id, trip.value.version)
        const next = 'trip' in answer ? answer.trip : answer
        adopt(next)
        return { trip: next, problem: 'trip' in answer ? answer.problem : null }
      } catch (error) {
        if (errorCode(error) === 'TripChangedError' || errorStatus(error) === 404) await reload()
        throw error
      }
    })
    queue = result.catch(() => undefined).finally(() => pending.value--)
    return result
  }

  onSignOut(close)

  return { trip, missing, fromDevice, pending, canEdit, isOwner, open, close, reload, heard, run }
})

/**
 * `run` with the messages a page shows: errors as a toast, and a note when a
 * route could not be computed. Resolves to the trip, or null after an error.
 */
export function useTripChanges() {
  const store = useTripStore()
  const toast = useAppToast()
  const { t } = useI18n()

  return async function change(action: (id: string, version: number) => Promise<Answer>): Promise<Trip | null> {
    try {
      const { trip, problem } = await store.run(action)
      if (problem) toast.info(t('trips.route.problemTitle'), t(`trips.route.problem.${problem}`))
      return trip
    } catch (error) {
      toast.error(error)
      return null
    }
  }
}
