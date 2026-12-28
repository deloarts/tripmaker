<script setup lang="ts">
/** Keeps the trip, its documents and a part of the map on this device. */
import { computed, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { useAppToast } from '@/core/composables/useAppToast'
import { activeLocale } from '@/core/i18n'
import { useLayoutStore } from '@/core/stores/layoutStore'
import { offlineTrips } from '@/features/trips/offlineTrips'
import type { Trip } from '@/features/trips/types'
import { useMapSourcesStore } from '@/shared/map/mapSourcesStore'
import { downloadMap, type Progress } from '@/shared/map/offlineTiles'

const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{ trip: Trip }>()

const { t } = useI18n()
const toast = useAppToast()
const sources = useMapSourcesStore()
const layout = useLayoutStore()
const busy = ref(false)
const progress = ref<Progress | null>(null)
let running: AbortController | null = null

const isSaved = computed(() => offlineTrips.saved.value.has(props.trip.id))
const mapAllowed = computed(() => {
  const { base } = sources
  return !!base?.allows_offline && (base.kind === 'style' || base.kind === 'raster')
})

async function keepTrip() {
  busy.value = true
  try {
    const failed = await offlineTrips.save(props.trip)
    toast.success(failed ? t('trips.offline.savedPartly', failed) : t('trips.offline.saved'))
  } catch (error) {
    toast.error(error)
  } finally {
    busy.value = false
  }
}

async function keepMap() {
  if (!sources.base) return
  running = new AbortController()
  progress.value = { done: 0, total: 0 }
  try {
    const bytes = await downloadMap(
      sources.base,
      layout.isDarkMode,
      props.trip.stops.map((s) => s.place),
      props.trip.legs.flatMap((l) => l.geometry),
      (next) => (progress.value = next),
      running.signal,
    )
    const size = new Intl.NumberFormat(activeLocale.value.tag, { style: 'unit', unit: 'megabyte', maximumFractionDigits: 1 }).format(bytes / 1_048_576)
    toast.success(t('trips.offline.mapSaved', { size }))
  } catch (error) {
    if (!running.signal.aborted) toast.error(error, 'trips.offline.mapFailed')
  } finally {
    progress.value = null
  }
}

onBeforeUnmount(() => running?.abort())
</script>

<template>
  <Dialog v-model:visible="visible" modal :header="t('trips.offline.title')" class="offline-dialog">
    <p v-if="!offlineTrips.available()" class="hint">{{ t('trips.offline.unavailable') }}</p>
    <div v-else class="offline">
      <p class="hint">{{ t('trips.offline.hint') }}</p>
      <h3 class="panel-title">{{ t('trips.offline.trip') }}</h3>
      <p v-if="isSaved" role="status">{{ t('trips.offline.saved') }}</p>
      <div class="offline-actions">
        <Button v-if="!isSaved" icon="mdi mdi-download-outline" :label="t('trips.offline.save')" :loading="busy" @click="keepTrip" />
        <Button v-else outlined icon="mdi mdi-delete-outline" :label="t('trips.offline.remove')" @click="offlineTrips.remove(trip.id)" />
      </div>
      <h3 class="panel-title">{{ t('trips.offline.map') }}</h3>
      <p class="hint">{{ mapAllowed ? t('trips.offline.mapHint') : t('trips.offline.mapOff') }}</p>
      <div v-if="progress" class="offline-progress">
        <ProgressBar :value="progress.total ? Math.round((progress.done / progress.total) * 100) : 0" :aria-label="t('trips.offline.map')" />
        <small class="text-muted">{{ t('trips.offline.progress', { done: progress.done, total: progress.total }) }}</small>
        <Button text size="small" :label="t('common.cancel')" @click="running?.abort()" />
      </div>
      <div v-else class="offline-actions">
        <Button outlined icon="mdi mdi-map-check-outline" :label="t('trips.offline.mapSave')" :disabled="!mapAllowed || !isSaved || !trip.stops.length" @click="keepMap" />
      </div>
    </div>
  </Dialog>
</template>

<style scoped lang="scss">
.offline-dialog {
  width: min(var(--dialog-width-sm), 100vw);
}

.offline,
.offline-progress {
  display: grid;
  gap: var(--space-3);
}

.offline-actions {
  display: flex;
}
</style>
