<script setup lang="ts">
/** How one gets from one stop to the next: the way to travel, places to pass, or typed values. */
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { updateLeg } from '@/features/trips/api/trips'
import PlaceField from '@/features/trips/components/PlaceField.vue'
import { fromUnit, toUnit } from '@/features/trips/format'
import { LEG_MODES, modeIcon, ROUTABLE } from '@/features/trips/kinds'
import { legRequest } from '@/features/trips/requests'
import { useTripChanges, useTripStore } from '@/features/trips/tripStore'
import type { Leg, LegRequest, PlaceRequest } from '@/features/trips/types'
import RichTextEditor from '@/shared/components/richText/RichTextEditor.vue'

const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{ leg: Leg | null }>()

const { t } = useI18n()
const store = useTripStore()
const change = useTripChanges()
const saving = ref(false)
const form = ref<LegRequest | null>(null)
const manual = ref(false)
const distance = ref<number | null>(null)
const hours = ref<number | null>(null)
const minutes = ref<number | null>(null)
const adding = ref(false)

const unit = computed(() => store.trip?.distance_unit ?? 'km')
const routable = computed(() => !!form.value && ROUTABLE.includes(form.value.mode))
const modes = computed(() => LEG_MODES.map((value) => ({ value, label: t(`trips.route.modes.${value}`) })))
const title = computed(() => {
  const name = (id?: string) => store.trip?.stops.find((s) => s.id === id)?.place.name ?? ''
  return t('trips.route.legTitle', { from: name(props.leg?.from_stop_id), to: name(props.leg?.to_stop_id) })
})

watch(visible, (open) => {
  if (!open || !props.leg) return
  const { leg } = props
  form.value = legRequest(leg)
  manual.value = leg.source === 'typed' || !ROUTABLE.includes(leg.mode)
  distance.value = leg.distance_m === null ? null : Math.round(toUnit(leg.distance_m, unit.value) * 10) / 10
  hours.value = leg.duration_s === null ? null : Math.floor(leg.duration_s / 3600)
  minutes.value = leg.duration_s === null ? null : Math.round((leg.duration_s % 3600) / 60)
  adding.value = false
})

// No service computes a ferry or a flight, so their times are typed.
watch(routable, (can) => {
  if (!can) manual.value = true
})

function addVia(place: PlaceRequest | null) {
  if (place) form.value?.via.push(place)
  adding.value = false
}

async function save() {
  const { leg } = props
  if (!leg || !form.value) return
  const seconds = ((hours.value ?? 0) * 60 + (minutes.value ?? 0)) * 60
  const typed = manual.value && (distance.value !== null || seconds > 0)
  const body: LegRequest = {
    ...form.value,
    distance_m: typed && distance.value !== null ? fromUnit(distance.value, unit.value) : null,
    duration_s: typed && seconds ? seconds : null,
  }
  saving.value = true
  const saved = await change((id, version) => updateLeg(id, version, leg.id, body))
  saving.value = false
  if (saved) visible.value = false
}
</script>

<template>
  <Dialog v-model:visible="visible" modal :header="title" class="leg-dialog">
    <form v-if="form" class="leg-form" @submit.prevent="save">
      <div class="field">
        <span id="leg-mode-label">{{ t('trips.route.mode') }}</span>
        <SelectButton v-model="form.mode" :options="modes" option-label="label" option-value="value" :allow-empty="false" aria-labelledby="leg-mode-label" class="modes">
          <template #option="{ option }">
            <span class="mdi" :class="modeIcon(option.value)" aria-hidden="true" /> {{ option.label }}
          </template>
        </SelectButton>
      </div>
      <div v-if="routable" class="toggle-field">
        <ToggleSwitch v-model="manual" input-id="leg-manual" />
        <label for="leg-manual">{{ t('trips.route.manual') }}</label>
      </div>
      <div v-if="manual" class="leg-values">
        <div class="field">
          <label for="leg-distance">{{ t('trips.route.distance', { unit }) }}</label>
          <InputNumber v-model="distance" input-id="leg-distance" :min="0" :max="50000" :max-fraction-digits="1" fluid />
        </div>
        <div class="field">
          <label for="leg-hours">{{ t('trips.route.hours') }}</label>
          <InputNumber v-model="hours" input-id="leg-hours" :min="0" :max="700" fluid />
        </div>
        <div class="field">
          <label for="leg-minutes">{{ t('trips.route.minutes') }}</label>
          <InputNumber v-model="minutes" input-id="leg-minutes" :min="0" :max="59" fluid />
        </div>
      </div>
      <div class="field">
        <span class="field-label">{{ t('trips.route.via') }}</span>
        <ol v-if="form.via.length" class="via-list">
          <li v-for="(place, index) in form.via" :key="`${index}-${place.name}`">
            <span>{{ place.name }}</span>
            <Button type="button" icon="mdi mdi-close" text rounded size="small" :aria-label="t('trips.lists.remove', { text: place.name })" @click="form.via.splice(index, 1)" />
          </li>
        </ol>
        <PlaceField v-if="adding" :model-value="null" input-id="leg-via" :label="t('trips.place.label')" @update:model-value="addVia" />
        <div v-else-if="form.via.length < 10">
          <Button type="button" size="small" text icon="mdi mdi-plus" :label="t('trips.route.viaAdd')" @click="adding = true" />
        </div>
      </div>
      <div class="field">
        <label for="leg-days">{{ t('trips.route.days') }}</label>
        <InputNumber v-model="form.days" input-id="leg-days" :min="0" :max="30" show-buttons :allow-empty="false" />
        <small class="field-hint">{{ t('trips.route.daysHint') }}</small>
      </div>
      <div class="field">
        <span id="leg-note-label">{{ t('trips.stop.note') }}</span>
        <RichTextEditor v-model="form.note" labelledby="leg-note-label" />
      </div>
      <div class="dialog-actions">
        <Button type="button" :label="t('common.cancel')" text @click="visible = false" />
        <Button type="submit" :label="t('common.save')" :loading="saving" />
      </div>
    </form>
  </Dialog>
</template>

<style scoped lang="scss">
.leg-dialog {
  width: min(var(--dialog-width-md), 100vw);
}

.leg-form {
  display: grid;
  gap: var(--space-4);
}

.modes {
  flex-wrap: wrap;
}

.leg-values {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr;
  gap: var(--space-3);
}

.via-list {
  display: grid;
  gap: var(--space-1);
  padding: 0;
  list-style: none;

  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}
</style>
