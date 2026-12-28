<script setup lang="ts">
/**
 * Searches towns, places and addresses as one types. The backend asks the
 * map service, so requests wait for a pause in typing and an outdated one is
 * cancelled. A picked place leaves the field empty for the next one.
 */
import { ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'

import { useAppToast } from '@/core/composables/useAppToast'
import { searchPlaces } from '@/features/trips/api/trips'
import type { FoundPlace } from '@/features/trips/types'
import MapCredit from '@/shared/map/MapCredit.vue'
import { useMapSourcesStore } from '@/shared/map/mapSourcesStore'

const props = withDefaults(
  defineProps<{ near?: { lat: number; lon: number } | null; inputId?: string }>(),
  { near: null, inputId: undefined },
)
const emit = defineEmits<{ pick: [place: FoundPlace] }>()

const { t } = useI18n()
const toast = useAppToast()
const sources = useMapSourcesStore()
const ownId = useId()
const text = ref<string | FoundPlace>('')
const found = ref<FoundPlace[]>([])
let running: AbortController | null = null

async function search({ query }: { query: string }) {
  running?.abort()
  running = new AbortController()
  const { signal } = running
  try {
    const places = await searchPlaces(query.trim(), props.near, signal)
    if (!signal.aborted) found.value = places
  } catch (error) {
    if (signal.aborted) return
    // A new list ends the field's loading state.
    found.value = []
    toast.error(error)
  }
}

function pick({ value }: { value: FoundPlace }) {
  emit('pick', value)
  text.value = ''
  found.value = []
}
</script>

<template>
  <AutoComplete
    v-model="text"
    :input-id="inputId ?? ownId"
    :suggestions="found"
    option-label="name"
    :min-length="3"
    :delay="500"
    :placeholder="t('trips.search.label')"
    :aria-label="t('trips.search.label')"
    :empty-search-message="t('trips.search.none')"
    fluid
    class="place-search"
    @complete="search"
    @option-select="pick"
  >
    <template #option="{ option }">
      <span class="place-option">
        <strong>{{ option.name }}</strong>
        <small v-if="option.address" class="text-muted">{{ option.address }}</small>
      </span>
    </template>
    <template #footer>
      <MapCredit v-if="found.length" :credit="sources.capabilities.credit" />
    </template>
  </AutoComplete>
</template>

<style scoped lang="scss">
.place-option {
  display: grid;
  max-width: min(26rem, 80vw);
  white-space: normal;
}
</style>
