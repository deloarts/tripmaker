<script setup lang="ts">
/** Adds a stop at a place, or edits one. */
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { daysBetween } from '@/core/utils/calendarDates'
import { addStop, updateStop } from '@/features/trips/api/trips'
import PlaceField from '@/features/trips/components/PlaceField.vue'
import { slotFor } from '@/features/trips/itinerary'
import { stopRequest } from '@/features/trips/requests'
import { useTripChanges, useTripStore } from '@/features/trips/tripStore'
import type { PlaceRequest, Stop, StopRequest } from '@/features/trips/types'
import ClockField from '@/shared/components/ClockField.vue'
import DayField from '@/shared/components/DayField.vue'
import RichTextEditor from '@/shared/components/richText/RichTextEditor.vue'

const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{ stop?: Stop | null; place?: PlaceRequest | null; day?: string | null; nights?: number; near?: { lat: number; lon: number } | null }>()
const emit = defineEmits<{ saved: [stopId: string] }>()

const { t } = useI18n()
const store = useTripStore()
const change = useTripChanges()
const saving = ref(false)

type Form = Omit<StopRequest, 'place'> & { place: PlaceRequest | null }
const blank = (): Form => ({
  place: props.place ? { ...props.place } : null,
  nights: props.nights ?? 1,
  arrival_date: null,
  arrival_time: null,
  departure_time: null,
  note: '',
})
const form = ref<Form>(blank())
const position = ref<number | null>(null)

watch(visible, (open) => {
  if (!open) return
  form.value = props.stop ? stopRequest(props.stop) : blank()
  position.value = store.trip?.stops.length ?? 0
  if (props.day && !props.stop && store.trip) {
    const slot = slotFor(props.day, store.trip)
    position.value = slot.position
    form.value.arrival_date = slot.arrival_date
  }
}, { immediate: true })

const positions = computed(() => [
  { value: 0, label: t('trips.stop.first') },
  ...(store.trip?.stops ?? []).map((stop, index) => ({
    value: index + 1,
    label: t('trips.stop.after', { name: stop.place.name }),
  })),
])

/** The nights from here to the next stop or the end of the trip, offered for a new stop. */
const openNights = computed(() => {
  const { trip } = store
  if (props.stop || !trip || position.value === null) return 0
  const before = trip.stops[position.value - 1]
  const start = form.value.arrival_date ?? (position.value ? before?.departs_on : trip.start_date)
  const next = trip.stops[position.value]
  const end = next ? next.arrives_on : trip.end_date
  return start && end ? Math.min(365, Math.max(0, daysBetween(start, end))) : 0
})

async function save() {
  const { place, ...rest } = form.value
  if (!place) return
  saving.value = true
  const body = { ...rest, place }
  const before = new Set(store.trip?.stops.map((s) => s.id))
  const stop = props.stop
  const trip = await change((id, version) =>
    stop ? updateStop(id, version, stop.id, body) : addStop(id, version, { ...body, position: position.value }),
  )
  saving.value = false
  if (!trip) return
  visible.value = false
  emit('saved', stop?.id ?? trip.stops.find((s) => !before.has(s.id))?.id ?? '')
}
</script>

<template>
  <Dialog v-model:visible="visible" modal :header="stop ? t('trips.stop.edit') : t('trips.stop.add')" class="stop-dialog">
    <form class="stop-form" @submit.prevent="save">
      <PlaceField v-model="form.place" input-id="stop-place" :label="t('trips.place.label')" :near="near" />
      <div class="form-grid">
        <div class="field">
          <label for="stop-nights">{{ t('trips.stop.nights') }}</label>
          <InputNumber v-model="form.nights" input-id="stop-nights" :min="0" :max="365" show-buttons fluid :allow-empty="false" />
          <small class="field-hint">{{ form.nights ? '\u00a0' : t('trips.stop.passing') }}</small>
          <div v-if="openNights && openNights !== form.nights">
            <Button type="button" size="small" text :label="t('trips.stop.allNights', openNights)" @click="form.nights = openNights" />
          </div>
        </div>
        <div v-if="!stop && positions.length > 1" class="field">
          <label id="stop-position-label" for="stop-position">{{ t('trips.stop.position') }}</label>
          <Select id="stop-position" v-model="position" :options="positions" option-label="label" option-value="value" aria-labelledby="stop-position-label" fluid />
        </div>
        <div class="field">
          <label for="stop-arrival">{{ t('trips.stop.arrivalTime') }}</label>
          <ClockField v-model="form.arrival_time" input-id="stop-arrival" />
        </div>
        <div class="field">
          <label for="stop-departure">{{ t('trips.stop.departureTime') }}</label>
          <ClockField v-model="form.departure_time" input-id="stop-departure" />
        </div>
        <div class="field">
          <label for="stop-fixed">{{ t('trips.stop.fixedArrival') }}</label>
          <DayField v-model="form.arrival_date" input-id="stop-fixed" />
          <small class="field-hint">{{ t('trips.stop.fixedArrivalHint') }}</small>
        </div>
      </div>
      <div class="field">
        <span id="stop-note-label">{{ t('trips.stop.note') }}</span>
        <RichTextEditor v-model="form.note" labelledby="stop-note-label" />
      </div>
      <div class="dialog-actions">
        <Button type="button" :label="t('common.cancel')" text @click="visible = false" />
        <Button type="submit" :label="stop ? t('common.save') : t('trips.stop.add')" :loading="saving" :disabled="!form.place" />
      </div>
    </form>
  </Dialog>
</template>

<style scoped lang="scss">
.stop-dialog {
  width: min(var(--dialog-width-md), 100vw);
}

.stop-form {
  display: grid;
  gap: var(--space-4);
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}
</style>
