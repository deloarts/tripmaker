<script setup lang="ts">
/** One item of the plan in a list, with what matters on the way and its actions. */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import DocumentLinks from '@/features/trips/components/DocumentLinks.vue'
import { formatClock, formatDay, formatLocal, formatMoney, itemTitle, momentTitle, zoneLabel } from '@/features/trips/format'
import { itemIcon } from '@/features/trips/kinds'
import type { Item, PublicItem } from '@/features/trips/types'
import { isOpenVisit } from '@/features/trips/visits'
import RichText from '@/shared/components/richText/RichText.vue'

const props = withDefaults(
  defineProps<{ item: Item | PublicItem; editable?: boolean; selected?: boolean; showDates?: boolean; ending?: boolean; returnable?: boolean }>(),
  { editable: false, selected: false, showDates: true, ending: false, returnable: false },
)
const emit = defineEmits<{ select: []; edit: []; remove: []; accept: []; addReturn: [] }>()

const { t, te } = useI18n()

const full = computed(() => ('booking' in props.item ? props.item : null))
const status = computed(() => full.value?.booking?.status ?? ('booking_status' in props.item ? props.item.booking_status : null))
const price = computed(() => {
  const source = full.value ? full.value.booking : 'price' in props.item ? props.item : null
  return source?.price != null && source.currency ? formatMoney(source.price, source.currency) : ''
})
const place = computed(() => {
  const { place: from, end_place: to } = props.item
  // A ride is usually named after its two locations already.
  if (from && to) return [from, to].every((p) => props.item.title.includes(p.name)) ? '' : `${from.name} - ${to.name}`
  return from && from.name !== props.item.title ? from.name : ''
})
const when = computed(() => {
  const { start_date, start_time, end_date, end_time, start_zone, end_zone } = props.item
  if (props.showDates && isOpenVisit(props.item)) return t('trips.item.sometime')
  const zones = start_zone && end_zone && start_zone !== end_zone
  const point = (day: string | null, time: string | null, zone: string, withDay: boolean) =>
    [withDay && day ? formatDay(day) : '', formatClock(time), zones && time ? zoneLabel(zone, day) : '']
      .filter(Boolean)
      .join(' ')
  const start = point(start_date, start_time, start_zone, props.showDates)
  const end = point(end_date, end_time, end_zone, props.showDates && end_date !== start_date)
  // In a list by day, the day an item begins and the day it ends each show their own time.
  if (!props.showDates && end_date && end_date !== start_date) return props.ending ? end : start
  return [start, end].filter(Boolean).join(' - ')
})
const details = computed(() =>
  Object.entries(full.value?.details ?? {})
    .filter(([key]) => te(`trips.item.fields.${key}`))
    .map(([key, value]) => ({
      key,
      label: t(`trips.item.fields.${key}`),
      value: key.startsWith('check_') ? formatClock(String(value)) : String(value),
    })),
)
const severity = computed(() => ({ to_book: 'warn', booked: 'success', cancelled: 'secondary' })[status.value ?? 'booked'])
const navigation = computed(() => (props.item.place ? `geo:${props.item.place.lat},${props.item.place.lon}?q=${props.item.place.lat},${props.item.place.lon}` : ''))
</script>

<template>
  <article class="item-card" :class="{ selected, cancelled: status === 'cancelled' }">
    <span class="mdi item-icon" :class="itemIcon(item)" aria-hidden="true" />
    <div class="item-text">
      <button type="button" class="item-title" @click="emit('select')">
        {{ showDates ? itemTitle(item) : momentTitle(item, ending) }}
      </button>
      <small v-if="when" class="text-muted">{{ when }}</small>
      <small v-if="place" class="text-muted">{{ place }}</small>
      <div v-if="status || price || full?.draft" class="item-tags">
        <Tag v-if="full?.draft" :value="t('trips.draft')" severity="info" />
        <Tag v-if="status" :value="t(`trips.booking.status.${status}`)" :severity="severity" />
        <small v-if="price">{{ price }}</small>
      </div>
      <div v-if="editable && full?.draft" class="item-actions">
        <Button size="small" text icon="mdi mdi-check" :label="t('trips.drafts.accept')" @click="emit('accept')" />
        <Button size="small" text severity="danger" icon="mdi mdi-delete-outline" :label="t('common.delete')" @click="emit('remove')" />
      </div>
      <template v-if="selected">
        <dl v-if="details.length || full?.booking" class="item-details">
          <template v-for="d in details" :key="d.key">
            <dt>{{ d.label }}</dt>
            <dd>{{ d.value }}</dd>
          </template>
          <template v-if="full?.booking?.booked_with">
            <dt>{{ t('trips.booking.bookedWith') }}</dt>
            <dd>{{ full.booking.booked_with }}</dd>
          </template>
          <template v-if="full?.booking?.confirmation">
            <dt>{{ t('trips.booking.confirmation') }}</dt>
            <dd>{{ full.booking.confirmation }}</dd>
          </template>
          <template v-if="full?.booking?.cancel_until">
            <dt>{{ t('trips.booking.cancelUntil') }}</dt>
            <dd>{{ formatLocal(full.booking.cancel_until) }}</dd>
          </template>
          <template v-if="full?.booking?.contact">
            <dt>{{ t('trips.booking.contact') }}</dt>
            <dd class="multiline">{{ full.booking.contact }}</dd>
          </template>
          <template v-if="item.place?.address">
            <dt>{{ t('trips.place.address') }}</dt>
            <dd>{{ item.place.address }}</dd>
          </template>
        </dl>
        <RichText v-if="full?.note" :text="full.note" />
        <DocumentLinks v-if="full?.documents.length" :documents="full.documents" />
        <div v-if="item.url || navigation" class="item-links">
          <a v-if="item.url" :href="item.url" target="_blank" rel="noopener noreferrer"><span class="mdi mdi-web" aria-hidden="true" /> {{ t('trips.place.website') }}</a>
          <a v-if="navigation" :href="navigation"><span class="mdi mdi-navigation-variant-outline" aria-hidden="true" /> {{ t('trips.place.navigate') }}</a>
        </div>
        <div v-if="editable" class="item-actions">
          <slot name="actions" />
          <Button size="small" text icon="mdi mdi-pencil" :label="t('common.edit')" @click="emit('edit')" />
          <Button v-if="returnable && item.kind === 'transport' && item.place && item.end_place" size="small" text icon="mdi mdi-swap-horizontal" :label="t('trips.booking.addReturn')" @click="emit('addReturn')" />
          <Button v-if="!full?.draft" size="small" text severity="danger" icon="mdi mdi-delete-outline" :label="t('common.delete')" @click="emit('remove')" />
        </div>
      </template>
    </div>
  </article>
</template>

<style scoped lang="scss">
.item-card {
  display: grid;
  grid-template-columns: 1.5rem minmax(0, 1fr);
  gap: var(--space-2);
  padding: var(--space-2);
  border-radius: var(--p-border-radius-md);

  &.selected {
    background: var(--p-highlight-background);
  }

  &.cancelled .item-title {
    text-decoration: line-through;
  }
}

.item-icon {
  margin-block: 0;
  color: var(--p-primary-color);
}

.item-text {
  display: grid;
  justify-items: start;
  gap: var(--space-1);
  min-width: 0;
}

.item-title {
  padding: 0;
  color: var(--p-text-color);
  font: inherit;
  font-weight: 700;
  text-align: start;
  overflow-wrap: anywhere;
  background: none;
  border: 0;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--p-focus-ring-color);
    outline-offset: 2px;
  }
}

.item-tags,
.item-links,
.item-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.item-links {
  column-gap: var(--space-3);
}

// The buttons bring their own padding, so they need no gap to fit one row.
.item-actions {
  gap: 0;
}

.item-details {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: var(--space-1) var(--space-3);
  margin: var(--space-1) 0;
  font-size: var(--font-size-sm);

  dt {
    color: var(--p-text-muted-color);
  }

  dd {
    overflow-wrap: anywhere;
  }
}

.multiline {
  white-space: pre-line;
}
</style>
