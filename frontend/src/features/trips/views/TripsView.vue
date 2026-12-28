<script setup lang="ts">
/** All trips of the user, and those others opened to everybody, as cards or together on one map. */
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import { Permission } from '@/core/auth/permissions'
import { useAppToast } from '@/core/composables/useAppToast'
import { useCurrentUserStore } from '@/core/stores/currentUserStore'
import { importTrip, listOpenTrips } from '@/features/trips/api/trips'
import InvitationList from '@/features/trips/components/InvitationList.vue'
import TripCard from '@/features/trips/components/TripCard.vue'
import TripDialog from '@/features/trips/components/TripDialog.vue'
import { groupTrips, type TripGroup } from '@/features/trips/grouping'
import { offlineTrips } from '@/features/trips/offlineTrips'
import type { TripSummary } from '@/features/trips/types'
import { useTripList } from '@/features/trips/useTripList'
import EmptyState from '@/shared/components/EmptyState.vue'
import PageHeader from '@/shared/components/PageHeader.vue'
import { pickFiles } from '@/shared/composables/fileTransfer'
import TripMap from '@/shared/map/TripMap.vue'
import type { MapLine, MapMarker } from '@/shared/map/types'

const { t } = useI18n()
const router = useRouter()
const toast = useAppToast()
const { trips, state, load } = useTripList()
const canCreate = useCurrentUserStore().hasPermission(Permission.WRITE_TRIPS)
const openTrips = ref<TripSummary[]>([])
// The page still shows the user's own trips when these cannot be loaded.
onMounted(async () => (openTrips.value = await listOpenTrips().catch(() => [])))
const creating = ref(false)
const importing = ref(false)
const showArchived = ref(false)
const view = ref<'cards' | 'map'>('cards')
const views = computed(() => [
  { value: 'cards', label: t('trips.asCards') },
  { value: 'map', label: t('trips.asMap') },
])

const groups = computed(() => {
  const grouped = groupTrips(trips.value)
  const shown: TripGroup[] = ['upcoming', 'ideas', 'past', ...(showArchived.value ? (['archived'] as const) : [])]
  return [...shown.map((key) => ({ key, trips: grouped[key] })), { key: 'open', trips: openTrips.value }].filter((g) => g.trips.length)
})
const hasArchived = computed(() => trips.value.some((trip) => trip.archived))

const shownTrips = computed(() => groups.value.flatMap((g) => g.trips).filter((trip) => trip.stops.length))
const markers = computed<MapMarker[]>(() =>
  shownTrips.value.map((trip) => ({ ...trip.stops[0]!, id: trip.id, label: trip.title, icon: 'mdi-map-marker-outline', tone: 'stop' })),
)
const lines = computed<MapLine[]>(() =>
  shownTrips.value.map((trip) => ({ id: trip.id, points: trip.stops.map((s) => [s.lon, s.lat]), dashed: true })),
)

const open = (id: string) => router.push({ name: 'trip', params: { id } })

async function upload() {
  const [file] = await pickFiles('.tri,.json,application/json')
  if (!file) return
  importing.value = true
  try {
    const trip = await importTrip(file)
    toast.success(t('trips.tripImported'))
    await open(trip.id)
  } catch (error) {
    toast.error(error)
  } finally {
    importing.value = false
  }
}
</script>

<template>
  <div class="trips-page">
    <PageHeader :title="t('trips.title')">
      <SelectButton v-if="groups.length" v-model="view" :options="views" option-label="label" option-value="value" :allow-empty="false" :aria-label="t('map.types')" />
      <Button v-if="canCreate && state !== 'device'" icon="mdi mdi-upload" :label="t('trips.import')" severity="secondary" outlined :loading="importing" @click="upload" />
      <Button v-if="canCreate && state !== 'device'" icon="mdi mdi-plus" :label="t('trips.new')" @click="creating = true" />
    </PageHeader>
    <InvitationList v-if="state !== 'device'" />
    <Message v-if="state === 'device'" severity="warn">{{ t('trips.fromDevice') }}</Message>

    <div v-if="state === 'loading'" class="trip-grid" role="status">
      <Skeleton v-for="n in 3" :key="n" height="16rem" />
      <span class="visually-hidden">{{ t('common.loading') }}</span>
    </div>
    <EmptyState v-else-if="state === 'failed'" :message="t('trips.failed')" icon="mdi mdi-cloud-off-outline">
      <Button :label="t('trips.retry')" @click="load" />
    </EmptyState>
    <EmptyState v-else-if="!trips.length && !openTrips.length" :message="t('trips.empty')" icon="mdi mdi-map-outline">
      <Button v-if="canCreate" icon="mdi mdi-plus" :label="t('trips.new')" @click="creating = true" />
    </EmptyState>
    <div v-else-if="view === 'map'" class="trips-map">
      <TripMap :markers="markers" :lines="lines" @select="open" />
    </div>
    <template v-else>
      <section v-for="group in groups" :key="group.key" class="trip-group">
        <h2 class="panel-title">{{ t(`trips.groups.${group.key}`) }}</h2>
        <div class="trip-grid">
          <TripCard v-for="trip in group.trips" :key="trip.id" :trip="trip" :on-device="offlineTrips.saved.value.has(trip.id)" />
        </div>
      </section>
    </template>
    <div v-if="hasArchived" class="toggle-field">
      <ToggleSwitch v-model="showArchived" input-id="trips-archived" />
      <label for="trips-archived">{{ t('trips.showArchived') }}</label>
    </div>
    <TripDialog v-model:visible="creating" @created="open($event.id)" />
  </div>
</template>

<style scoped lang="scss">
.trips-page,
.trip-group {
  display: grid;
  gap: var(--space-4);
}

.trip-group {
  gap: var(--space-2);
}

.trip-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(17rem, 100%), 1fr));
  gap: var(--space-4);
}

.trips-map {
  height: min(70vh, 46rem);
  overflow: hidden;
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-content-border-radius);
}
</style>
