<script setup lang="ts">
/** A trip behind a public link: its map and its days, read only and without a session. */
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

import { errorStatus } from '@/core/utils/errors'
import { getSharedTrip } from '@/features/trips/api/trips'
import CostSummary from '@/features/trips/components/CostSummary.vue'
import DaysTab from '@/features/trips/components/DaysTab.vue'
import ItemCard from '@/features/trips/components/ItemCard.vue'
import { formatDistance, formatDuration, formatSpan } from '@/features/trips/format'
import { ideas, itinerary, totals, type Day } from '@/features/trips/itinerary'
import { itemAreas, itemMarkers, legLines, markedId, pointsOf, pointsOfDay, stopMarkers, transferLines, visitLinks } from '@/features/trips/mapContent'
import type { PublicTrip } from '@/features/trips/types'
import ContentCard from '@/shared/components/ContentCard.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import { useMapSourcesStore } from '@/shared/map/mapSourcesStore'
import TripMap from '@/shared/map/TripMap.vue'

const { t } = useI18n()
const route = useRoute()
const sources = useMapSourcesStore()
const map = useTemplateRef<InstanceType<typeof TripMap>>('map')
const trip = shallowRef<PublicTrip | null>(null)
const problem = ref<'gone' | 'failed' | null>(null)
const selected = ref<string | null>(null)

async function load() {
  const token = String(route.params.token)
  problem.value = null
  try {
    const [answer] = await Promise.all([getSharedTrip(token), sources.loadShared(token)])
    trip.value = answer
  } catch (error) {
    const status = errorStatus(error)
    problem.value = status === 404 || status === 403 ? 'gone' : 'failed'
  }
}
void load()

/** The day whose round the map shows. */
const shownDay = ref<number | null>(null)
const markers = computed(() => (trip.value ? [...itemMarkers(trip.value.items), ...stopMarkers(trip.value.stops)] : []))
const lines = computed(() => {
  if (!trip.value) return []
  const days = itinerary(trip.value)
  const shown = days.find((day) => day.number === shownDay.value)
  return [...legLines(trip.value.legs), ...visitLinks(trip.value.stops, trip.value.items, shown), ...transferLines(days, shownDay.value)]
})
const sum = computed(() => totals(trip.value?.legs ?? []))
const open = computed(() => ideas(trip.value?.items ?? []))

function showDay(day: Day) {
  shownDay.value = shownDay.value === day.number ? null : day.number
  if (!shownDay.value) return
  const points = pointsOfDay(day)
  if (points.length) map.value?.fit(points)
}

watch(selected, (id) => {
  const marker = markers.value.find((m) => m.id === id)
  const leg = trip.value?.legs.find((l) => l.id === id)
  if (marker) map.value?.show(marker)
  else if (leg) map.value?.fit(leg.geometry.map(([lon, lat]) => ({ lon: lon!, lat: lat! })))
})
</script>

<template>
  <EmptyState v-if="problem" icon="mdi mdi-link-off" :message="problem === 'gone' ? t('trips.share.gone') : t('trips.failed')">
    <Button v-if="problem === 'failed'" :label="t('trips.retry')" @click="load" />
  </EmptyState>
  <Skeleton v-else-if="!trip" height="60vh" />
  <div v-else class="shared-trip">
    <header>
      <h1>{{ trip.title }}</h1>
      <p class="text-muted">
        {{ formatSpan(trip.first_day, trip.last_day) }} | {{ t('trips.stops', trip.stops.filter((stop) => stop.nights).length) }}<template v-if="sum.distance"> | {{ formatDistance(sum.distance, trip.distance_unit) }}</template><template v-if="sum.duration">, {{ formatDuration(sum.duration) }}</template>
      </p>
      <p v-if="trip.description" class="description">{{ trip.description }}</p>
    </header>
    <div class="shared-map">
      <TripMap ref="map" :markers="markers" :lines="lines" :areas="itemAreas(trip.items)" :start="pointsOf(trip)" :selected="selected" :credit="trip.credit" @select="selected = markedId($event)" />
    </div>
    <ContentCard as="section">
      <DaysTab v-model:selected="selected" :trip="trip" :shown-day="shownDay" @show-day="showDay" />
      <template v-if="open.length">
        <h2 class="panel-title">{{ t('trips.tabs.ideas') }}</h2>
        <ItemCard v-for="item in open" :key="item.id" :item="item" :selected="selected === item.id" @select="selected = selected === item.id ? null : item.id" />
      </template>
      <CostSummary :costs="trip.costs" />
    </ContentCard>
  </div>
</template>

<style scoped lang="scss">
.shared-trip {
  display: grid;
  gap: var(--space-4);
}

.description {
  white-space: pre-line;
}

.shared-map {
  height: min(60vh, 40rem);
  overflow: hidden;
  border-radius: var(--p-content-border-radius);
}
</style>
