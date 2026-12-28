<script setup lang="ts">
/** A place that was searched or clicked, and what can be done with it. */
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MenuMethods } from 'openvue/menu'

import type { BookingKind } from '@/features/trips/bookings'
import { formatDistance, formatWeekday } from '@/features/trips/format'
import type { Day } from '@/features/trips/itinerary'
import { itemIcon } from '@/features/trips/kinds'
import type { PlaceRequest, Stop } from '@/features/trips/types'
import { baseOf } from '@/features/trips/visits'
import { distanceBetween } from '@/shared/map/geometry'

const props = defineProps<{ place: PlaceRequest; days: readonly Day[]; stops: readonly Stop[]; unit: 'km' | 'mi'; loading?: boolean }>()
const emit = defineEmits<{
  addStop: []
  /** Without a day it is for any day at the stop, and without both an idea. */
  visit: [day: Day | null, stopId: string | null]
  book: [kind: BookingKind]
  close: []
}>()

/** What one finds on a map to book is mostly a hotel. */
const KINDS: readonly BookingKind[] = ['stay', 'rental', 'transport']

const { t } = useI18n()
const coordinates = computed(() => `${props.place.lat.toFixed(5)}, ${props.place.lon.toFixed(5)}`)
const menu = useTemplateRef<MenuMethods>('menu')
/** How far the place is from a base, in a straight line. */
const distanceTo = (stop: Stop | null | undefined) => (stop ? formatDistance(distanceBetween(stop.place, props.place), props.unit) : '')
const anyDay = computed(() =>
  props.stops.filter((stop) => stop.nights).map((stop) => ({ label: stop.place.name, distance: distanceTo(stop), command: () => emit('visit', null, stop.id) })),
)
const oneDay = computed(() =>
  props.days.flatMap((day) =>
    day.date
      ? [{ label: [t('trips.days.day', { n: day.number }), formatWeekday(day.date), baseOf(day)?.place.name].filter(Boolean).join(' | '), distance: distanceTo(baseOf(day)), command: () => emit('visit', day, null) }]
      : [],
  ),
)
const choices = computed(() =>
  [
    { label: t('trips.item.sometimeAt'), items: anyDay.value },
    { label: t('trips.item.onDay'), items: oneDay.value },
  ].filter((group) => group.items.length),
)
</script>

<template>
  <section class="picked" role="status">
    <div class="picked-head">
      <div class="picked-text">
        <strong>{{ place.name }}</strong>
        <small class="text-muted">{{ loading ? t('common.loading') : place.address || coordinates }}</small>
      </div>
      <Button icon="mdi mdi-close" text rounded size="small" :aria-label="t('trips.place.close')" @click="emit('close')" />
    </div>
    <div class="picked-actions">
      <Button v-if="choices.length" size="small" icon="mdi mdi-map-marker-plus-outline" :label="t('trips.place.visit')" aria-haspopup="menu" :disabled="loading" @click="menu?.toggle($event)" />
      <Menu ref="menu" :model="choices" popup class="visit-days">
        <template #item="{ item, props: link }">
          <a v-bind="link.action" class="visit-choice">
            <span>{{ item.label }}</span>
            <small v-if="item.distance" class="text-muted" :title="t('trips.days.beeline', { distance: item.distance })">{{ item.distance }}</small>
          </a>
        </template>
      </Menu>
      <Button size="small" outlined icon="mdi mdi-home-map-marker" :label="t('trips.place.addStop')" :disabled="loading" @click="emit('addStop')" />
      <Button size="small" outlined icon="mdi mdi-lightbulb-outline" :label="t('trips.place.addIdea')" :disabled="loading" @click="emit('visit', null, null)" />
    </div>
    <div class="picked-actions" role="group" aria-labelledby="picked-book">
      <small id="picked-book" class="picked-label text-muted">{{ t('trips.place.book') }}</small>
      <Button v-for="kind in KINDS" :key="kind" size="small" outlined :icon="`mdi ${itemIcon({ kind })}`" :label="t(`trips.booking.kinds.${kind}`)" :aria-label="t(`trips.booking.add.${kind}`)" :disabled="loading" @click="emit('book', kind)" />
    </div>
  </section>
</template>

<style scoped lang="scss">
.picked {
  display: grid;
  gap: var(--space-2);
  padding: var(--space-3);
  background: var(--p-highlight-background);
  border-radius: var(--p-content-border-radius);
}

.picked-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.picked-text {
  display: grid;
  min-width: 0;
}

.picked-label {
  flex-basis: 100%;
}

.picked-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.visit-choice {
  justify-content: space-between;
  gap: var(--space-4);

  small {
    flex: none;
  }
}

// A long trip has more days than fit on the screen.
:global(.visit-days) {
  max-height: min(24rem, 60vh);
  overflow-y: auto;
}
</style>
