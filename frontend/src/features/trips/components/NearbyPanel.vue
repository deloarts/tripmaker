<script setup lang="ts">
/** Finds hotels, fuel or sights around a stop or along a leg and adds what is found to the plan. */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { useAppToast } from '@/core/composables/useAppToast'
import { findPlaces } from '@/features/trips/api/trips'
import { PLACE_CATEGORIES } from '@/features/trips/kinds'
import type { FoundPlace, PlaceCategory, Trip } from '@/features/trips/types'
import { useMapSourcesStore } from '@/shared/map/mapSourcesStore'

/** What was found, shown as pins by the page. */
const found = defineModel<FoundPlace[]>('found', { required: true })
const props = defineProps<{ trip: Trip; selected: string | null }>()
const emit = defineEmits<{ close: []; show: [place: FoundPlace]; add: [place: FoundPlace, stopId: string | null] }>()

const { t } = useI18n()
const toast = useAppToast()
const sources = useMapSourcesStore()

const areas = computed(() => {
  const nameOf = (id: string) => props.trip.stops.find((s) => s.id === id)?.place.name ?? ''
  return [
    ...props.trip.stops.map((s) => ({ value: s.id, label: t('trips.nearby.atStop', { name: s.place.name }) })),
    ...props.trip.legs
      .filter((l) => l.source === 'routed')
      .map((l) => ({
        value: l.id,
        label: t('trips.nearby.onLeg', { name: t('trips.route.legTitle', { from: nameOf(l.from_stop_id), to: nameOf(l.to_stop_id) }) }),
      })),
  ]
})
const area = ref<string | null>(areas.value.find((a) => a.value === props.selected)?.value ?? areas.value[0]?.value ?? null)
const categories = computed(() => PLACE_CATEGORIES.map((value) => ({ value, label: t(`trips.nearby.categories.${value}`) })))
const chosen = ref<PlaceCategory[]>(['hotel'])
const searching = ref(false)
const searched = ref(false)

async function search() {
  const stop = props.trip.stops.find((s) => s.id === area.value)
  if (!area.value || !chosen.value.length) return
  searching.value = true
  try {
    found.value = await findPlaces(
      chosen.value,
      stop ? { lat: stop.place.lat, lon: stop.place.lon } : { trip_id: props.trip.id, leg_id: area.value },
    )
    searched.value = true
  } catch (error) {
    toast.error(error)
  } finally {
    searching.value = false
  }
}

const stopId = computed(() => props.trip.stops.find((s) => s.id === area.value)?.id ?? null)
const web = (url: string) => (/^https?:\/\//.test(url) ? url : '')
</script>

<template>
  <section class="nearby" :aria-label="t('trips.nearby.title')">
    <header>
      <h2 class="panel-title">{{ t('trips.nearby.title') }}</h2>
      <Button icon="mdi mdi-close" text rounded size="small" :aria-label="t('common.close')" @click="emit('close')" />
    </header>
    <p v-if="!sources.capabilities.places" class="empty-note">{{ t('trips.nearby.off') }}</p>
    <form v-else class="nearby-form" @submit.prevent="search">
      <div class="field">
        <label id="nearby-area-label" for="nearby-area">{{ t('trips.nearby.where') }}</label>
        <Select id="nearby-area" v-model="area" :options="areas" option-label="label" option-value="value" aria-labelledby="nearby-area-label" fluid />
      </div>
      <div class="field">
        <label id="nearby-what-label" for="nearby-what">{{ t('trips.nearby.what') }}</label>
        <MultiSelect id="nearby-what" v-model="chosen" :options="categories" option-label="label" option-value="value" :selection-limit="5" aria-labelledby="nearby-what-label" fluid />
      </div>
      <Button type="submit" icon="mdi mdi-magnify" :label="t('trips.nearby.search')" :loading="searching" :disabled="!area || !chosen.length" />
    </form>
    <p v-if="searched" role="status" class="hint">{{ found.length ? t('trips.nearby.count', found.length) : t('trips.nearby.none') }}</p>
    <ul>
      <li v-for="(place, index) in found" :key="`${place.provider_id}-${index}`">
        <div class="found-text">
          <button type="button" @click="emit('show', place)">{{ place.name }}</button>
          <small class="text-muted">
            {{ place.category ? t(`trips.nearby.categories.${place.category}`) : '' }}
            <a v-if="web(place.website)" :href="web(place.website)" target="_blank" rel="noopener noreferrer">{{ t('trips.place.website') }}</a>
            {{ place.phone }}
          </small>
        </div>
        <Button icon="mdi mdi-plus" text rounded :aria-label="t('trips.nearby.add', { name: place.name })" @click="emit('add', place, stopId)" />
      </li>
    </ul>
  </section>
</template>

<style scoped lang="scss">
.nearby,
.nearby-form {
  display: grid;
  gap: var(--space-3);

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  ul {
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid var(--p-content-border-color);
  }
}

.found-text {
  display: grid;
  justify-items: start;
  min-width: 0;
  padding-block: var(--space-1);

  button {
    padding: 0;
    color: var(--p-text-color);
    font: inherit;
    font-weight: 700;
    text-align: start;
    background: none;
    border: 0;
    cursor: pointer;

    &:focus-visible {
      outline: 2px solid var(--p-focus-ring-color);
      outline-offset: 2px;
    }
  }
}
</style>
