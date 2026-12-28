/** The day whose round the map shows, and the road of the round once somebody asked for it. */
import { computed, ref, shallowRef, type Ref } from 'vue'

import { useAppToast } from '@/core/composables/useAppToast'
import { computeRoute } from '@/features/trips/api/trips'
import type { Day } from '@/features/trips/itinerary'
import { roundOf } from '@/features/trips/visits'

const keyOf = (day: Day | undefined) => JSON.stringify(day && roundOf(day))

export function useDayRound(days: Readonly<Ref<readonly Day[]>>) {
  const toast = useAppToast()
  const shownDay = ref<number | null>(null)
  const computing = ref(false)
  const computedRoute = shallowRef<{ key: string; route: Awaited<ReturnType<typeof computeRoute>> } | null>(null)
  const shown = computed(() => days.value.find((day) => day.number === shownDay.value))
  /** Null again as soon as the visits of the day change. */
  const round = computed(() => {
    const own = computedRoute.value
    return own && own.key === keyOf(shown.value) ? own.route : null
  })

  async function computeRound(day: Day) {
    const wanted = roundOf(day)
    if (!wanted) return
    computing.value = true
    try {
      computedRoute.value = { key: keyOf(day), route: await computeRoute(wanted.points, wanted.mode) }
    } catch (error) {
      toast.error(error)
    } finally {
      computing.value = false
    }
  }

  return { shownDay, shown, computing, round, computeRound }
}
