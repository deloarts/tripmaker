<script setup lang="ts">
/** Creates a trip or edits the one that is open. */
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { useAppToast } from '@/core/composables/useAppToast'
import { addDays, daysBetween } from '@/core/utils/calendarDates'
import { createTrip, getPrivacyDefaults, moveTrip, updateTrip } from '@/features/trips/api/trips'
import { currencies, DEFAULT_CURRENCY, DEFAULT_UNIT } from '@/features/trips/format'
import { TRIP_STATUSES } from '@/features/trips/kinds'
import { tripRequest } from '@/features/trips/requests'
import { useTripChanges } from '@/features/trips/tripStore'
import type { Trip, TripRequest } from '@/features/trips/types'
import DayField from '@/shared/components/DayField.vue'
import ImageUpload from '@/shared/components/ImageUpload.vue'

const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{ trip?: Trip | null }>()
const emit = defineEmits<{ created: [trip: Trip] }>()

const { t } = useI18n()
const toast = useAppToast()
const change = useTripChanges()

const blank = (): TripRequest => ({
  title: '',
  description: '',
  start_date: null,
  end_date: null,
  currency: DEFAULT_CURRENCY,
  distance_unit: DEFAULT_UNIT,
  daily_drive_limit_minutes: null,
  status: 'idea',
  archived: false,
  // The backend chooses until the default is known.
  visibility: null,
  cover_file_id: null,
})
const form = ref<TripRequest>(blank())
const moveDates = ref(true)
const saving = ref(false)

const mayChoose = ref(false)
// Only an owner decides who sees the trip.
const isOwner = computed(() => !props.trip || props.trip.role === 'owner')

watch(visible, async (open) => {
  if (!open) return
  mayChoose.value = false
  form.value = props.trip ? tripRequest(props.trip) : blank()
  if (!isOwner.value) return
  const opened = form.value
  // Without the setting the trip keeps what it has, and a new one gets the default when it is saved.
  const defaults = await getPrivacyDefaults().catch(() => null)
  if (!defaults || form.value !== opened) return
  mayChoose.value = defaults.users_may_change_visibility
  if (!props.trip || !mayChoose.value) form.value.visibility = defaults.default_trip_visibility
})
const openToAll = computed({
  get: () => form.value.visibility === 'instance',
  set: (on) => (form.value.visibility = on ? 'instance' : 'private'),
})

const statuses = computed(() => TRIP_STATUSES.map((value) => ({ value, label: t(`trips.status.${value}`) })))
const units = computed(() => (['km', 'mi'] as const).map((value) => ({ value, label: t(`trips.form.${value}`) })))
const currencyOptions = computed(() => currencies())
const limitHours = computed({
  get: () => (form.value.daily_drive_limit_minutes === null ? null : form.value.daily_drive_limit_minutes / 60),
  set: (hours) => (form.value.daily_drive_limit_minutes = hours ? Math.round(hours * 60) : null),
})
// Moving only makes sense from one date to another.
const canMove = computed(
  () => !!props.trip?.start_date && !!form.value.start_date && form.value.start_date !== props.trip.start_date,
)

/** The end keeps its distance from the start, and there is none without one. */
function changeStart(value: string | null) {
  const { start_date: start, end_date: end } = form.value
  form.value.start_date = value
  if (!value) form.value.end_date = null
  else if (start && end) form.value.end_date = addDays(end, daysBetween(start, value))
}

async function save() {
  saving.value = true
  try {
    const body = { ...form.value, title: form.value.title.trim() }
    if (!props.trip) {
      emit('created', await createTrip(body))
      visible.value = false
      return
    }
    const start = body.start_date
    if (canMove.value && moveDates.value && start) {
      if (!(await change((id, version) => moveTrip(id, version, start)))) return
    }
    if (await change((id, version) => updateTrip(id, version, body))) visible.value = false
  } catch (error) {
    toast.error(error)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Dialog v-model:visible="visible" modal :header="trip ? t('trips.form.edit') : t('trips.form.create')" class="trip-dialog">
    <form class="trip-form" @submit.prevent="save">
      <div class="field">
        <label for="trip-title">{{ t('trips.form.title') }}</label>
        <InputText id="trip-title" v-model="form.title" required maxlength="200" autofocus fluid />
      </div>
      <div class="form-grid">
        <div class="field">
          <label for="trip-start">{{ t('trips.form.startDate') }}</label>
          <DayField :model-value="form.start_date ?? null" input-id="trip-start" @update:model-value="changeStart" />
          <small class="field-hint">{{ t('trips.form.startDateHint') }}</small>
          <div v-if="canMove" class="toggle-field">
            <ToggleSwitch v-model="moveDates" input-id="trip-move" />
            <label for="trip-move">{{ t('trips.form.moveDates') }}</label>
          </div>
        </div>
        <div class="field">
          <label for="trip-end">{{ t('trips.form.endDate') }}</label>
          <DayField :model-value="form.end_date ?? null" input-id="trip-end" :min="form.start_date" :disabled="!form.start_date" @update:model-value="form.end_date = $event" />
          <small class="field-hint">{{ t('trips.form.endDateHint') }}</small>
        </div>
        <div class="field">
          <label id="trip-status-label" for="trip-status">{{ t('trips.form.status') }}</label>
          <Select id="trip-status" v-model="form.status" :options="statuses" option-label="label" option-value="value" aria-labelledby="trip-status-label" fluid />
        </div>
        <div class="field">
          <label id="trip-currency-label" for="trip-currency">{{ t('trips.form.currency') }}</label>
          <Select
            id="trip-currency"
            v-model="form.currency"
            :options="currencyOptions"
            option-label="name"
            option-value="code"
            filter
            aria-labelledby="trip-currency-label"
            fluid
          />
        </div>
        <div class="field">
          <label id="trip-unit-label" for="trip-unit">{{ t('trips.form.unit') }}</label>
          <Select id="trip-unit" v-model="form.distance_unit" :options="units" option-label="label" option-value="value" aria-labelledby="trip-unit-label" fluid />
        </div>
        <div class="field">
          <label for="trip-limit">{{ t('trips.form.driveLimit') }}</label>
          <InputNumber v-model="limitHours" input-id="trip-limit" :min="0.5" :max="24" :max-fraction-digits="1" fluid />
          <small class="field-hint">{{ t('trips.form.driveLimitHint') }}</small>
        </div>
      </div>
      <div class="field">
        <label for="trip-description">{{ t('trips.form.description') }}</label>
        <Textarea id="trip-description" v-model="form.description" rows="3" auto-resize maxlength="20000" fluid />
      </div>
      <div v-if="isOwner" class="toggle-field">
        <ToggleSwitch v-model="openToAll" input-id="trip-open" :disabled="!mayChoose" aria-describedby="trip-open-hint" />
        <div class="toggle-text">
          <label for="trip-open">{{ t('trips.form.open') }}</label>
          <small id="trip-open-hint" class="field-hint">{{ mayChoose || form.visibility === null ? t('trips.form.openHint') : t('trips.form.openFixed') }}</small>
        </div>
      </div>
      <ImageUpload v-if="trip" v-model="form.cover_file_id" :label="t('trips.form.cover')" compact />
      <div v-if="trip" class="toggle-field">
        <ToggleSwitch v-model="form.archived" input-id="trip-archived" />
        <label for="trip-archived">{{ t('trips.form.archived') }}</label>
      </div>
      <div class="dialog-actions">
        <Button type="button" :label="t('common.cancel')" text @click="visible = false" />
        <Button type="submit" :label="trip ? t('common.save') : t('common.create')" :loading="saving" :disabled="!form.title.trim()" />
      </div>
    </form>
  </Dialog>
</template>

<style scoped lang="scss">
.trip-dialog {
  width: min(var(--dialog-width-md), 100vw);
}

.trip-form {
  display: grid;
  gap: var(--space-4);
}

.toggle-text {
  display: grid;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}
</style>
