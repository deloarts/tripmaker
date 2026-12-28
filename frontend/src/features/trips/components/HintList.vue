<script setup lang="ts">
/** What does not add up in the plan. A hint changes nothing by itself; clicking it shows what it is about, and some offer the change that settles them. */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { nightsFor } from '@/features/trips/bookings'
import { formatDay, formatMinutes, itemTitle } from '@/features/trips/format'
import type { Hint, Item, Stop, Trip } from '@/features/trips/types'

const props = defineProps<{ trip: Trip; editable: boolean }>()
const emit = defineEmits<{ select: [id: string]; setNights: [stop: Stop, nights: number]; addPlace: [stay: Item]; addStop: [day: string]; extend: [day: string] }>()
const { t } = useI18n()

function nameOf(hint: Hint): string {
  const item = props.trip.items.find((i) => i.id === hint.item_id)
  if (item) return itemTitle(item)
  const stopName = (id: string | null | undefined) => props.trip.stops.find((s) => s.id === id)?.place.name ?? ''
  const leg = props.trip.legs.find((l) => l.id === hint.leg_id)
  if (leg) return t('trips.route.legTitle', { from: stopName(leg.from_stop_id), to: stopName(leg.to_stop_id) })
  return stopName(hint.stop_id)
}

function actionOf(hint: Hint): { label: string; run: () => void } | null {
  if (!props.editable) return null
  const { day } = hint
  if (hint.kind === 'night_without_base' && day) return { label: t('trips.days.chooseStop'), run: () => emit('addStop', day) }
  if (hint.kind === 'beyond_end' && day) return { label: t('trips.hints.extend', { day: formatDay(day) }), run: () => emit('extend', day) }
  const stay = props.trip.items.find((i) => i.id === hint.item_id)
  if (!stay) return null
  if (hint.kind === 'stay_without_place') return { label: t('trips.hints.addPlace'), run: () => emit('addPlace', stay) }
  const stop = props.trip.stops.find((s) => s.id === hint.stop_id)
  if (hint.kind !== 'stay_beyond_place' || !stop) return null
  const nights = nightsFor(stay, stop)
  return nights === null
    ? null
    : { label: t('trips.hints.setNights', { name: stop.place.name, n: nights }, nights), run: () => emit('setNights', stop, nights) }
}

const rows = computed(() =>
  props.trip.hints.map((hint, index) => ({
    key: `${hint.kind}-${index}`,
    action: actionOf(hint),
    target: hint.item_id ?? hint.leg_id ?? hint.stop_id,
    text: t(
      `trips.hints.${hint.kind}`,
      { name: nameOf(hint), place: props.trip.stops.find((s) => s.id === hint.stop_id)?.place.name ?? '', day: formatDay(hint.day), n: hint.amount ?? 1, time: formatMinutes(hint.amount ?? 0) },
      hint.amount ?? 1,
    ),
  })),
)
</script>

<template>
  <ul class="hint-list">
    <li v-for="row in rows" :key="row.key">
      <span class="mdi mdi-alert-circle-outline" aria-hidden="true" />
      <button type="button" @click="row.target && emit('select', row.target)">{{ row.text }}</button>
      <div v-if="row.action" class="hint-action">
        <Button size="small" outlined :label="row.action.label" @click="row.action.run()" />
      </div>
    </li>
  </ul>
</template>

<style scoped lang="scss">
.hint-list {
  display: grid;
  gap: var(--space-2);
  padding: 0;
  list-style: none;

  .hint-action {
    grid-column: 2;
    margin-top: var(--space-1);
  }

  li {
    display: grid;
    grid-template-columns: 1.5rem minmax(0, 1fr);
  }

  li > button {
    padding: 0;
    color: inherit;
    font: inherit;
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
