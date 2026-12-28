<script setup lang="ts">
/**
 * The place of a stop or an item: searched, picked on the map, or typed by
 * hand, which always works, also without a map service.
 */
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import PlaceSearch from '@/features/trips/components/PlaceSearch.vue'
import { barePlace, placeRequest } from '@/features/trips/requests'
import type { FoundPlace, PlaceRequest } from '@/features/trips/types'
import { useMapSourcesStore } from '@/shared/map/mapSourcesStore'

const model = defineModel<PlaceRequest | null>({ required: true })
withDefaults(
  defineProps<{ inputId: string; label: string; near?: { lat: number; lon: number } | null; required?: boolean; mapPick?: boolean; hideable?: boolean }>(),
  { near: null, required: false, mapPick: false, hideable: false },
)
const emit = defineEmits<{ pickOnMap: [] }>()

const { t } = useI18n()
const sources = useMapSourcesStore()
const byHand = ref(false)
const typed = reactive({ name: '', lat: null as number | null, lon: null as number | null })
const complete = computed(() => typed.name.trim() !== '' && typed.lat !== null && typed.lon !== null)

function pick(place: FoundPlace) {
  model.value = placeRequest(place)
}

function edit() {
  Object.assign(typed, { name: model.value?.name ?? '', lat: model.value?.lat ?? null, lon: model.value?.lon ?? null })
  byHand.value = true
}

function take() {
  const { lat, lon } = typed
  if (lat === null || lon === null) return
  const moved = !model.value || model.value.lat !== lat || model.value.lon !== lon
  // A new name for the same point keeps its address; a new point does not.
  model.value = moved ? barePlace(typed.name.trim(), lat, lon) : { ...model.value!, name: typed.name.trim() }
  byHand.value = false
}
</script>

<template>
  <div class="field">
    <label :for="inputId">{{ label }}</label>
    <div v-if="byHand" class="by-hand">
      <InputText :id="inputId" v-model="typed.name" :placeholder="t('trips.place.name')" :aria-label="t('trips.place.name')" maxlength="200" fluid />
      <div class="coordinates">
        <InputNumber v-model="typed.lat" :placeholder="t('trips.place.lat')" :aria-label="t('trips.place.lat')" :min="-90" :max="90" :max-fraction-digits="6" fluid />
        <InputNumber v-model="typed.lon" :placeholder="t('trips.place.lon')" :aria-label="t('trips.place.lon')" :min="-180" :max="180" :max-fraction-digits="6" fluid />
      </div>
      <div class="place-actions">
        <Button type="button" size="small" :label="t('trips.place.take')" :disabled="!complete" @click="take" />
        <Button type="button" size="small" text :label="t('common.cancel')" @click="byHand = false" />
      </div>
    </div>
    <div v-else-if="model" class="chosen">
      <span class="mdi mdi-map-marker-outline" aria-hidden="true" />
      <span class="chosen-text">
        <strong>{{ model.name }}</strong>
        <small v-if="model.address" class="text-muted">{{ model.address }}</small>
        <small v-if="hideable && model.hidden" class="text-muted">{{ t('trips.place.isHidden') }}</small>
      </span>
      <Button
        v-if="hideable"
        type="button"
        :icon="model.hidden ? 'mdi mdi-eye-off-outline' : 'mdi mdi-eye-outline'"
        text
        rounded
        size="small"
        :title="model.hidden ? t('trips.place.show') : t('trips.place.hide')"
        :aria-label="model.hidden ? t('trips.place.show') : t('trips.place.hide')"
        @click="model = { ...model, hidden: !model.hidden }"
      />
      <Button :id="inputId" type="button" icon="mdi mdi-pencil" text rounded size="small" :aria-label="t('trips.place.byHand')" @click="edit" />
      <Button type="button" icon="mdi mdi-close" text rounded size="small" :aria-label="t('trips.place.remove')" @click="model = null" />
    </div>
    <template v-else>
      <PlaceSearch v-if="sources.capabilities.search" :input-id="inputId" :near="near" @pick="pick" />
      <div class="place-actions">
        <Button v-if="mapPick" type="button" size="small" text icon="mdi mdi-map-marker-plus-outline" :label="t('trips.place.onMap')" @click="emit('pickOnMap')" />
        <Button :id="sources.capabilities.search ? undefined : inputId" type="button" size="small" text icon="mdi mdi-keyboard-outline" :label="t('trips.place.byHand')" @click="edit" />
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
.by-hand {
  display: grid;
  gap: var(--space-2);
}

.coordinates {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2);
}

.place-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);
}

.chosen {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2);
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-border-radius-md);
}

.chosen-text {
  display: grid;
  flex: 1;
  min-width: 0;
}
</style>
