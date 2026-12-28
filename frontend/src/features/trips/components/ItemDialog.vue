<script setup lang="ts">
/**
 * Adds or edits one item of the plan. The form follows the kind: an area asks
 * for a circle or a drawn shape, and what one books (rides, rentals and
 * stays) only for what a booking says, names itself and keeps the rest behind
 * a button. Picking on the map closes the dialog for a moment, so
 * the form lives with the page (`form`) and not with the dialog.
 */
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { useAppToast } from '@/core/composables/useAppToast'
import { addDays } from '@/core/utils/calendarDates'
import { isAtStop, legForRide, newStopFor, stopOfStay, stopToProlong } from '@/features/trips/bookings'
import PlaceField from '@/features/trips/components/PlaceField.vue'
import { currencies, formatSpan, fromUnit, itemTitle, toUnit } from '@/features/trips/format'
import {
  BOOKABLE,
  BOOKING_STATUSES,
  DETAIL_FIELDS,
  HAS_END_PLACE,
  ITEM_KINDS,
  itemIcon,
  PAID_STATES,
  SUBTYPES,
} from '@/features/trips/kinds'
import { emptyBooking, placeRequest } from '@/features/trips/requests'
import { isVisit } from '@/features/trips/visits'
import { useTripStore } from '@/features/trips/tripStore'
import type { Document, ItemKind, ItemRequest } from '@/features/trips/types'
import { useItemSave } from '@/features/trips/useItemSave'
import { uploadImage } from '@/shared/api/files'
import ClockField from '@/shared/components/ClockField.vue'
import DayField from '@/shared/components/DayField.vue'
import RichTextEditor from '@/shared/components/richText/RichTextEditor.vue'
import { pickFiles } from '@/shared/composables/fileTransfer'

const visible = defineModel<boolean>('visible', { required: true })
const form = defineModel<ItemRequest | null>('form', { required: true })
const props = defineProps<{ itemId: string | null; documents: readonly Document[]; fixedKind?: boolean; draft?: boolean }>()
const emit = defineEmits<{ saved: [itemId: string]; pickOnMap: []; draw: [] }>()

/** Printed on every ticket or contract, so asked for right away. */
const MAIN_DETAILS = ['number', 'company']

const { t, te } = useI18n()
const toast = useAppToast()
const store = useTripStore()
const { saving, save } = useItemSave()
const uploading = ref(false)
// Names of the documents, those already stored and those added just now.
const names = ref(new Map<string, string>())

watch(
  () => props.documents,
  (documents) => {
    for (const d of documents) names.value.set(d.id, d.file_name)
  },
  { immediate: true },
)

/** What one books: the form asks for the essentials first. */
const short = computed(() => !!form.value && BOOKABLE.includes(form.value.kind))
const more = ref(false)
const mainDetails = computed(() => DETAIL_FIELDS[form.value?.kind ?? 'note'].filter((field) => MAIN_DETAILS.includes(field.key)))
const otherDetails = computed(() =>
  DETAIL_FIELDS[form.value?.kind ?? 'note'].filter((field) => !short.value || !MAIN_DETAILS.includes(field.key)),
)
const isStay = computed(() => form.value?.kind === 'stay')

/** A visit begins with where it leads, and its base follows from its day. */
const visit = computed(() => !!form.value && isVisit(form.value))

/** A visit is for a certain day, or for any day at its base. */
const wantsDay = ref(false)
const timing = computed({
  get: () => (wantsDay.value || form.value?.start_date ? 'day' : 'sometime'),
  set: (value) => {
    const f = form.value
    if (!f) return
    wantsDay.value = value === 'day'
    if (wantsDay.value) f.start_date ??= stop.value?.arrives_on ?? store.trip?.first_day ?? null
    else f.start_date = f.start_time = f.end_date = f.end_time = null
  },
})
const timings = computed(() => [
  { value: 'sometime', label: t('trips.item.sometime') },
  { value: 'day', label: t('trips.item.onDay') },
])

/** What a booking or a visit is called unless somebody names it. */
const ownTitle = computed(() => {
  const f = form.value
  if (f && visit.value) return f.place?.name ?? ''
  if (!f || !short.value) return ''
  const type = f.subtype ? t(`trips.item.subtypes.${f.subtype}`) : t(`trips.item.kinds.${f.kind}`)
  if (f.kind === 'stay') return f.place?.name ?? type
  if (f.kind === 'rental') return itemTitle({ kind: f.kind, subtype: f.subtype ?? '', title: '' })
  if (f.place && f.end_place) return t('trips.route.legTitle', { from: f.place.name, to: f.end_place.name })
  return f.end_place?.name ?? f.place?.name ?? [type, f.details.number].filter(Boolean).join(' ')
})
/** Whether the stop of a stay still follows its dates. */
const stopFollows = ref(false)
// The name of a stay is shown filled in, and follows the location until somebody types another.
watch(
  () => form.value?.place?.name ?? '',
  (name, before) => {
    if (form.value && isStay.value && (!form.value.title || form.value.title === before)) form.value.title = name
  },
)

/** Keeps the stop on the dates. A stay outside every stop belongs to none, unless it prolongs one. */
function followDates() {
  const f = form.value
  const all = store.trip?.stops ?? []
  if (!f?.start_date) return
  const found = stopOfStay(f.start_date, isStay.value ? (f.end_date ?? null) : null, all)
  if (!isStay.value || all.some((s) => !s.arrives_on)) f.stop_id = found ?? f.stop_id
  else f.stop_id = found ?? stopToProlong(f, all)
}

/** A stay where no stop is planned can bring its own, so one books a trip hotel by hotel. */
const newStop = computed(() =>
  form.value?.place && store.trip ? newStopFor({ ...form.value, stop_id: null }, store.trip) : null,
)
const withStop = ref(true)
/** Whether the stop of the stay moves to where the stay is. */
const moveStop = ref(false)
watch(
  visible,
  (open) => {
    if (!open || !form.value) return
    more.value = false
    stopFollows.value = isStay.value && (!props.itemId || !form.value.stop_id)
    withStop.value = true
    wantsDay.value = false
    if (stopFollows.value) followDates()
    // A title the form made itself is made again when the booking changes.
    if (isStay.value) form.value.title ||= form.value.place?.name ?? ''
    else if (short.value && form.value.title === ownTitle.value) form.value.title = ''
  },
  { immediate: true },
)
watch(
  () => [form.value?.kind, form.value?.start_date, form.value?.end_date, form.value?.place],
  () => {
    if (visit.value || (isStay.value && stopFollows.value)) followDates()
  },
)
const leg = computed(() => (form.value && store.trip ? legForRide(form.value, store.trip) : null))
const useForLeg = ref(true)

function turnAround() {
  if (form.value) [form.value.place, form.value.end_place] = [form.value.end_place, form.value.place]
}

const header = computed(() => {
  if (props.itemId) return t('trips.item.edit')
  return props.fixedKind && form.value ? t(`trips.booking.add.${form.value.kind}`) : t('trips.item.create')
})

const kinds = computed(() => ITEM_KINDS.map((value) => ({ value, label: t(`trips.item.kinds.${value}`) })))
const subtypes = computed(() =>
  SUBTYPES[form.value?.kind ?? 'note'].map((value) => ({ value, label: t(`trips.item.subtypes.${value}`) })),
)
const stop = computed(() => store.trip?.stops.find((s) => s.id === form.value?.stop_id) ?? null)

/** The stop of a stay, which can be moved to where the stay is. */
const ownStop = computed(() =>
  isStay.value && form.value?.place && form.value.booking?.status !== 'cancelled' ? stop.value : null,
)
/** What a stop is called that is where the stay is. */
const stayName = computed(() => form.value?.title.trim() || ownTitle.value)
/** Whether the stop already is this stay, in its location and its name. */
const isOwnStop = computed(
  () => !!ownStop.value && !!form.value && isAtStop(form.value, ownStop.value) && ownStop.value.place.name === stayName.value,
)
// A stop that is the stay follows what is changed here, and another stop is another question.
watch([visible, () => form.value?.stop_id], ([open]) => {
  if (open) moveStop.value = isOwnStop.value
}, { immediate: true, flush: 'post' })

/** What the field for the stop holds besides the ids of the stops. */
const NONE = 'none'
const NEW = 'new'
const MOVE = 'move'
const bases = computed(() => store.trip?.stops ?? [])
/** What a stay can do for the route, the stops there are, and none of them. */
const stopGroups = computed(() => {
  const own = [
    ...(newStop.value ? [{ value: NEW, label: t('trips.booking.newBase'), dates: '' }] : []),
    ...(ownStop.value && !isOwnStop.value
      ? [{ value: MOVE, label: t('trips.booking.replaceBase', { base: ownStop.value.place.name }), dates: '' }]
      : []),
  ]
  const there = bases.value.map((s) => ({
    value: s.id,
    label: s.place.name,
    dates: s.arrives_on ? formatSpan(s.arrives_on, s.departs_on) : '',
  }))
  return [
    { label: t('trips.booking.asBase', { name: stayName.value }), options: own },
    { label: t('trips.item.stops'), options: there },
    { label: t('trips.item.otherStop'), options: [{ value: NONE, label: t('trips.item.noStop'), dates: '' }] },
  ].filter((group) => group.options.length)
})
const choice = computed({
  get: () => {
    if (form.value?.stop_id) return ownStop.value && moveStop.value && !isOwnStop.value ? MOVE : form.value.stop_id
    return newStop.value && withStop.value ? NEW : NONE
  },
  set: (value) => {
    if (!form.value) return
    // A new stop is only right as long as the dates are at no other one.
    stopFollows.value = value === NEW
    withStop.value = value === NEW
    moveStop.value = value === MOVE
    if (value !== MOVE) form.value.stop_id = value === NEW || value === NONE ? null : value
    suggestDates()
  },
})
const near = computed(() => stop.value?.place ?? store.trip?.stops[0]?.place ?? null)
const statuses = computed(() => BOOKING_STATUSES.map((value) => ({ value, label: t(`trips.booking.status.${value}`) })))
const paidStates = computed(() => PAID_STATES.map((value) => ({ value, label: t(`trips.booking.paid.${value}`) })))
const currencyOptions = computed(() => currencies())

/** What the two locations of a kind are called. */
const placeLabel = (part: 'start' | 'end') => {
  const own = `trips.place.ends.${form.value?.kind}.${part}`
  return te(own) ? t(own) : t('trips.place.label')
}

const label = (part: 'start' | 'end') => {
  const own = `trips.item.endLabels.${form.value?.kind}.${part}`
  return te(own) ? t(own) : t(`trips.item.${part}`)
}

/** Another kind has other types and fields; what the old one held does not fit. */
function changeKind(kind: ItemKind) {
  if (!form.value) return
  form.value.kind = kind
  form.value.subtype = ''
  form.value.details = {}
  if (!HAS_END_PLACE.includes(kind)) form.value.end_place = null
  if (BOOKABLE.includes(kind)) form.value.booking ??= emptyBooking()
  // Rides and rentals lead from one place to another and belong to none.
  if (HAS_END_PLACE.includes(kind)) form.value.stop_id = null
  suggestDates()
}

/** A stay without dates takes those of its stop, which is nearly always right. */
function suggestDates() {
  const f = form.value
  if (!f || f.start_date || f.kind !== 'stay' || !stop.value?.arrives_on) return
  f.start_date = stop.value.arrives_on
  f.end_date = stop.value.departs_on !== stop.value.arrives_on ? stop.value.departs_on : null
}

function changeStart(value: string | null) {
  if (!form.value) return
  form.value.start_date = value
  // An end before the new start is surely the old one.
  if (value && form.value.end_date && form.value.end_date < value) {
    form.value.end_date = form.value.kind === 'stay' ? addDays(value, 1) : value
  }
  // Most rides arrive on the day they leave.
  if (form.value.kind === 'transport') form.value.end_date ??= value
}

const hasBooking = computed({
  get: () => !!form.value?.booking,
  set: (on) => {
    if (form.value) form.value.booking = on ? emptyBooking() : null
  },
})
const deadline = computed(() => {
  const [day = null, time = null] = form.value?.booking?.cancel_until?.split('T') ?? []
  return { day, time }
})
function setDeadline(day: string | null, time: string | null) {
  if (form.value?.booking) form.value.booking.cancel_until = day ? `${day}T${(time ?? '23:59').slice(0, 5)}:00` : null
}
const price = computed({
  get: () => (form.value?.booking?.price == null ? null : Number(form.value.booking.price)),
  set: (value) => {
    if (form.value?.booking) form.value.booking.price = value
  },
})

const detail = (key: string) => form.value?.details[key] as never
function setDetail(key: string, value: unknown) {
  if (!form.value) return
  if (value === null || value === undefined || value === '') delete form.value.details[key]
  else form.value.details[key] = value
}
const unit = computed(() => store.trip?.distance_unit ?? 'km')
const radius = computed({
  get: () => (typeof form.value?.details.radius_m === 'number' ? toUnit(form.value.details.radius_m, unit.value) : null),
  set: (value) => setDetail('radius_m', value ? fromUnit(value, unit.value) : null),
})
const corners = computed(() => (Array.isArray(form.value?.details.shape) ? form.value.details.shape.length : 0))

async function addDocuments() {
  // The dialog may be closed or opened for another item before an upload is through.
  const target = form.value
  const files = await pickFiles('application/pdf,image/*', true)
  if (!files.length || !target) return
  uploading.value = true
  try {
    for (const file of files) {
      const stored = await uploadImage(file)
      if (form.value !== target) return
      names.value.set(stored.id, stored.file_name)
      target.document_ids.push(stored.id)
    }
  } catch (error) {
    toast.error(error)
  } finally {
    uploading.value = false
  }
}

async function submit() {
  const f = form.value
  if (!f) return
  const id = await save({
    itemId: props.itemId,
    body: { ...f, title: (f.kind === 'rental' ? '' : f.title.trim()) || ownTitle.value },
    newStop: choice.value === NEW ? newStop.value : null,
    movedStop: choice.value === MOVE ? ownStop.value : null,
    stopPlace: f.place ? { ...placeRequest(f.place), name: stayName.value, hidden: false } : null,
    way: useForLeg.value ? leg.value : null,
    onStopAdded: (stopId) => (f.stop_id = stopId),
  })
  if (id === null) return
  visible.value = false
  emit('saved', id)
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="header"
    class="item-dialog"
  >
    <form v-if="form" class="item-form" @submit.prevent="submit">
      <div v-if="!itemId && !fixedKind" class="field">
        <span id="item-kind-label">{{ t('trips.item.kind') }}</span>
        <SelectButton
          :model-value="form.kind"
          :options="kinds"
          option-label="label"
          option-value="value"
          :allow-empty="false"
          aria-labelledby="item-kind-label"
          class="kinds"
          @update:model-value="changeKind"
        >
          <template #option="{ option }">
            <span class="mdi" :class="itemIcon({ kind: option.value })" aria-hidden="true" /> {{ option.label }}
          </template>
        </SelectButton>
      </div>
      <div v-if="isStay" class="field">
        <label for="item-title">{{ t('trips.booking.stayName') }}</label>
        <InputText id="item-title" v-model="form.title" maxlength="200" :placeholder="ownTitle" fluid />
      </div>
      <PlaceField
        v-if="visit"
        v-model="form.place"
        input-id="item-place"
        :label="placeLabel('start')"
        :near="near"
        map-pick
        hideable
        @pick-on-map="emit('pickOnMap')"
      />
      <div class="form-grid">
        <div v-if="!short" class="field wide">
          <label for="item-title">{{ t('trips.item.title') }}</label>
          <InputText
            id="item-title"
            v-model="form.title"
            :required="!ownTitle"
            :placeholder="ownTitle"
            maxlength="200"
            :autofocus="!visit"
            fluid
          />
        </div>
        <div v-if="subtypes.length" class="field">
          <label id="item-subtype-label" for="item-subtype">{{ t('trips.item.subtype') }}</label>
          <Select
            id="item-subtype"
            v-model="form.subtype"
            :options="subtypes"
            option-label="label"
            option-value="value"
            aria-labelledby="item-subtype-label"
            fluid
          />
        </div>
        <div v-if="visit" class="field">
          <span id="item-timing-label">{{ t('trips.item.timing') }}</span>
          <SelectButton
            v-model="timing"
            :options="timings"
            option-label="label"
            option-value="value"
            :allow-empty="false"
            aria-labelledby="item-timing-label"
          />
        </div>
        <div v-if="(bases.length || newStop) && (visit ? timing === 'sometime' : !short || isStay || form.stop_id)" class="field">
          <label id="item-stop-label" for="item-stop">{{ t('trips.item.stop') }}</label>
          <Select
            id="item-stop"
            v-model="choice"
            :options="stopGroups"
            option-group-label="label"
            option-group-children="options"
            option-label="label"
            option-value="value"
            scroll-height="24rem"
            aria-labelledby="item-stop-label"
            fluid
          >
            <template #option="{ option }">
              <span class="stop-option">
                <span>{{ option.label }}</span>
                <small v-if="option.dates" class="text-muted">{{ option.dates }}</small>
              </span>
            </template>
          </Select>
          <small v-if="choice === NEW && newStop" class="field-hint">{{ t('trips.booking.newBaseHint', newStop.nights) }}</small>
          <small v-else-if="choice === MOVE" class="field-hint">{{ t('trips.booking.replaceBaseHint') }}</small>
          <small v-else-if="visit && choice === NONE" class="field-hint">{{ t('trips.item.asIdea') }}</small>
        </div>
      </div>

      <PlaceField
        v-if="!visit && form.kind !== 'note'"
        v-model="form.place"
        input-id="item-place"
        :label="placeLabel('start')"
        :near="near"
        map-pick
        hideable
        @pick-on-map="emit('pickOnMap')"
      />
      <template v-if="HAS_END_PLACE.includes(form.kind)">
        <PlaceField v-model="form.end_place" input-id="item-end-place" :label="placeLabel('end')" :near="near" hideable />
        <div v-if="form.place || form.end_place">
          <Button
            type="button"
            size="small"
            text
            icon="mdi mdi-swap-vertical"
            :label="t('trips.item.turnAround')"
            @click="turnAround"
          />
        </div>
      </template>

      <div v-if="form.kind === 'area'" class="form-grid">
        <div class="field">
          <label for="item-radius">{{ t('trips.item.radius', { unit }) }}</label>
          <InputNumber
            v-model="radius"
            input-id="item-radius"
            :min="0.01"
            :max="unit === 'km' ? 200 : 120"
            :max-fraction-digits="2"
            :disabled="corners > 0"
            fluid
          />
        </div>
        <div class="field">
          <span class="field-label">{{ corners ? t('trips.item.shape', { n: corners }) : '\u00a0' }}</span>
          <div class="actions">
            <Button
              type="button"
              outlined
              icon="mdi mdi-vector-polygon"
              :label="corners ? t('trips.item.redraw') : t('trips.item.draw')"
              @click="emit('draw')"
            />
            <Button
              v-if="corners"
              type="button"
              text
              icon="mdi mdi-close"
              :aria-label="t('trips.item.clearShape')"
              @click="setDetail('shape', null)"
            />
          </div>
        </div>
      </div>

      <div v-if="!visit || timing === 'day'" class="dates">
        <div class="field">
          <label for="item-start">{{ label('start') }}</label>
          <DayField :model-value="form.start_date" input-id="item-start" @update:model-value="changeStart" />
        </div>
        <div class="field">
          <label for="item-start-time">{{ t('trips.item.startTime') }}</label>
          <ClockField v-model="form.start_time" input-id="item-start-time" />
        </div>
        <div class="field">
          <label for="item-end">{{ label('end') }}</label>
          <DayField v-model="form.end_date" input-id="item-end" :min="form.kind === 'transport' ? null : form.start_date" />
        </div>
        <div class="field">
          <label for="item-end-time">{{ t('trips.item.endTime') }}</label>
          <ClockField v-model="form.end_time" input-id="item-end-time" />
        </div>
      </div>

      <div v-if="leg" class="toggle-field">
        <ToggleSwitch v-model="useForLeg" input-id="item-for-leg" />
        <label for="item-for-leg">{{ t('trips.booking.forLeg', { from: leg.from.place.name, to: leg.to.place.name }) }}</label>
      </div>

      <template v-if="short">
        <div class="form-grid">
          <div v-for="field in mainDetails" :key="field.key" class="field">
            <label :for="`item-${field.key}`">{{ t(`trips.item.fields.${field.key}`) }}</label>
            <InputText
              :id="`item-${field.key}`"
              :model-value="detail(field.key) ?? ''"
              maxlength="1000"
              fluid
              @update:model-value="setDetail(field.key, $event)"
            />
          </div>
          <template v-if="form.booking">
            <div class="field">
              <label for="booking-number">{{ t('trips.booking.confirmation') }}</label>
              <InputText id="booking-number" v-model="form.booking.confirmation" maxlength="200" autocomplete="off" fluid />
            </div>
            <div class="field">
              <label
                for="booking-price"
              >
                {{ t('trips.booking.priceIn', { currency: form.booking.currency || store.trip?.currency }) }}
              </label>
              <InputNumber v-model="price" input-id="booking-price" :min="0" :max-fraction-digits="2" fluid />
            </div>
            <div class="field">
              <label id="booking-status-label" for="booking-status">{{ t('trips.booking.statusLabel') }}</label>
              <Select
                id="booking-status"
                v-model="form.booking.status"
                :options="statuses"
                option-label="label"
                option-value="value"
                aria-labelledby="booking-status-label"
                fluid
              />
            </div>
          </template>
        </div>
        <div>
          <Button
            type="button"
            size="small"
            text
            :icon="more ? 'mdi mdi-chevron-up' : 'mdi mdi-chevron-down'"
            :label="more ? t('trips.booking.less') : t('trips.booking.more')"
            :aria-expanded="more"
            @click="more = !more"
          />
        </div>
      </template>

      <template v-if="!short || more">
        <div v-if="form.kind === 'transport'" class="field">
          <label for="item-title">{{ t('trips.item.title') }}</label>
          <InputText id="item-title" v-model="form.title" maxlength="200" :placeholder="ownTitle" fluid />
        </div>
        <div v-if="otherDetails.length" class="form-grid">
          <div v-for="field in otherDetails" :key="field.key" class="field">
            <label :for="`item-${field.key}`">{{ t(`trips.item.fields.${field.key}`) }}</label>
            <ClockField
              v-if="field.type === 'time'"
              :model-value="detail(field.key) ?? null"
              :input-id="`item-${field.key}`"
              @update:model-value="setDetail(field.key, $event)"
            />
            <InputNumber
              v-else-if="field.type === 'number'"
              :model-value="detail(field.key) ?? null"
              :input-id="`item-${field.key}`"
              :min="1"
              :max="field.key === 'duration_minutes' ? 20160 : 100"
              fluid
              @update:model-value="setDetail(field.key, $event)"
            />
            <InputText
              v-else
              :id="`item-${field.key}`"
              :model-value="detail(field.key) ?? ''"
              maxlength="1000"
              fluid
              @update:model-value="setDetail(field.key, $event)"
            />
          </div>
        </div>

        <div class="toggle-field">
          <ToggleSwitch v-model="hasBooking" input-id="item-has-booking" />
          <label for="item-has-booking">{{ t('trips.item.withBooking') }}</label>
        </div>
        <fieldset v-if="form.booking" class="booking">
          <legend class="panel-title">{{ t('trips.booking.title') }}</legend>
          <div class="form-grid">
            <div v-if="!short" class="field">
              <label id="booking-status-label" for="booking-status">{{ t('trips.booking.statusLabel') }}</label>
              <Select
                id="booking-status"
                v-model="form.booking.status"
                :options="statuses"
                option-label="label"
                option-value="value"
                aria-labelledby="booking-status-label"
                fluid
              />
            </div>
            <div class="field">
              <label id="booking-paid-label" for="booking-paid">{{ t('trips.booking.paidLabel') }}</label>
              <Select
                id="booking-paid"
                v-model="form.booking.paid"
                :options="paidStates"
                option-label="label"
                option-value="value"
                aria-labelledby="booking-paid-label"
                fluid
              />
            </div>
            <div v-if="!short" class="field">
              <label for="booking-price">{{ t('trips.booking.price') }}</label>
              <InputNumber v-model="price" input-id="booking-price" :min="0" :max-fraction-digits="2" fluid />
            </div>
            <div class="field">
              <label id="booking-currency-label" for="booking-currency">{{ t('trips.booking.currency') }}</label>
              <Select
                id="booking-currency"
                v-model="form.booking.currency"
                :options="currencyOptions"
                option-label="name"
                option-value="code"
                filter
                :placeholder="store.trip?.currency"
                show-clear
                aria-labelledby="booking-currency-label"
                fluid
                @update:model-value="form.booking.currency = $event ?? ''"
              />
            </div>
            <div class="field">
              <label for="booking-with">{{ t('trips.booking.bookedWith') }}</label>
              <InputText id="booking-with" v-model="form.booking.booked_with" maxlength="200" fluid />
            </div>
            <div v-if="!short" class="field">
              <label for="booking-number">{{ t('trips.booking.confirmation') }}</label>
              <InputText id="booking-number" v-model="form.booking.confirmation" maxlength="200" autocomplete="off" fluid />
            </div>
            <div class="field">
              <label for="booking-cancel">{{ t('trips.booking.cancelUntil') }}</label>
              <DayField
                :model-value="deadline.day"
                input-id="booking-cancel"
                @update:model-value="setDeadline($event, deadline.time)"
              />
            </div>
            <div class="field">
              <label for="booking-cancel-time">{{ t('trips.booking.cancelTime') }}</label>
              <ClockField
                :model-value="deadline.time"
                input-id="booking-cancel-time"
                :disabled="!deadline.day"
                @update:model-value="setDeadline(deadline.day, $event)"
              />
            </div>
            <div class="field wide">
              <label for="booking-contact">{{ t('trips.booking.contact') }}</label>
              <Textarea id="booking-contact" v-model="form.booking.contact" rows="2" auto-resize maxlength="2000" fluid />
            </div>
          </div>
        </fieldset>

        <div class="field">
          <label for="item-url">{{ t('trips.item.url') }}</label>
          <InputText id="item-url" v-model="form.url" type="url" maxlength="2048" placeholder="https://" fluid />
        </div>
        <div class="field">
          <span id="item-note-label">{{ t('trips.item.note') }}</span>
          <RichTextEditor v-model="form.note" labelledby="item-note-label" />
        </div>
        <div class="field">
          <span class="field-label">{{ t('trips.item.documents') }}</span>
          <ul v-if="form.document_ids.length" class="documents">
            <li v-for="(id, index) in form.document_ids" :key="id">
              <span>{{ names.get(id) ?? '' }}</span>
              <Button
                type="button"
                icon="mdi mdi-close"
                text
                rounded
                size="small"
                :aria-label="t('trips.item.removeDocument', { name: names.get(id) ?? '' })"
                @click="form.document_ids.splice(index, 1)"
              />
            </li>
          </ul>
          <div>
            <Button
              type="button"
              size="small"
              text
              icon="mdi mdi-paperclip"
              :label="t('trips.item.addDocument')"
              :loading="uploading"
              @click="addDocuments"
            />
          </div>
        </div>

      </template>

      <div class="dialog-actions">
        <Button type="button" :label="t('common.cancel')" text @click="visible = false" />
        <Button
          type="submit"
          :label="!itemId ? t('trips.item.add') : draft ? t('trips.drafts.save') : t('common.save')"
          :loading="saving"
          :disabled="!(form.title.trim() || ownTitle) || uploading"
        />
      </div>
    </form>
  </Dialog>
</template>

<style scoped lang="scss">
.item-dialog {
  width: min(var(--dialog-width-md), 100vw);
}

.item-form {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-4);
}

.kinds {
  flex-wrap: wrap;
}

.stop-option {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0 var(--space-4);
}

.actions {
  display: flex;
  gap: var(--space-1);
}

.dates {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: var(--space-3);
}

.booking {
  padding: var(--space-4);
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-content-border-radius);

  legend {
    padding: 0 var(--space-2);
  }
}

.documents {
  padding: 0;
  list-style: none;

  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    overflow-wrap: anywhere;
  }
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}

@media (min-width: $bp-sm) {
  .wide {
    grid-column: 1 / -1;
  }

  .dates {
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr) minmax(0, 3fr) minmax(0, 2fr);
  }
}
</style>
