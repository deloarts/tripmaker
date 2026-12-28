<script setup lang="ts">
/**
 * The bases one sleeps at, in their order with the legs between them. A stop
 * without a night is no base; it only stands on the way, without a number.
 * Stops are dragged by their handle or moved with the menu, which also works with a
 * keyboard.
 */
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MenuMethods } from 'openvue/menu'
import type { MenuItem } from 'openvue/menuitem'

import { orderStops, routeLegs, updateStop } from '@/features/trips/api/trips'
import ItemCard from '@/features/trips/components/ItemCard.vue'
import { formatClock, formatDistance, formatDuration, formatWeekday, itemTitle, NO_DAY } from '@/features/trips/format'
import { itemIcon, modeIcon, ROUTABLE } from '@/features/trips/kinds'
import { totals } from '@/features/trips/itinerary'
import { baseNumbers } from '@/features/trips/mapContent'
import { stopRequest } from '@/features/trips/requests'
import { useTripChanges, useTripStore } from '@/features/trips/tripStore'
import type { Item, Leg, Stop, Trip } from '@/features/trips/types'
import { isOpenVisit } from '@/features/trips/visits'
import EmptyState from '@/shared/components/EmptyState.vue'
import RichText from '@/shared/components/richText/RichText.vue'
import { useMapSourcesStore } from '@/shared/map/mapSourcesStore'

const selected = defineModel<string | null>('selected', { required: true })
const props = defineProps<{ trip: Trip; editable: boolean }>()
const emit = defineEmits<{
  editStop: [stop: Stop]
  removeStop: [stop: Stop]
  editLeg: [leg: Leg]
  addItem: [stop: Stop]
  editItem: [item: Item]
  removeItem: [item: Item]
  acceptItem: [item: Item]
}>()

const { t } = useI18n()
const store = useTripStore()
const change = useTripChanges()
const sources = useMapSourcesStore()
const menu = useTemplateRef<MenuMethods>('menu')
const menuItems = ref<MenuItem[]>([])
const dragged = ref<string | null>(null)
const target = ref<number | null>(null)

const legAfter = computed(() => new Map(props.trip.legs.map((leg) => [leg.from_stop_id, leg])))
const numbers = computed(() => baseNumbers(props.trip.stops))
const sum = computed(() => totals(props.trip.legs))
const unrouted = computed(
  () =>
    sources.capabilities.routes &&
    props.trip.legs.some((leg) => leg.source === 'straight' && ROUTABLE.includes(leg.mode)),
)
const itemsAt = (stop: Stop) => props.trip.items.filter((item) => item.stop_id === stop.id)
/** What is planned at a stop: the beds first, then the rest by its day, and what has none at the end. */
const rowsAt = (stop: Stop) => {
  const key = (item: Item) => `${item.kind === 'stay' ? 0 : 1}${item.start_date ?? NO_DAY}${item.start_time ?? ''}`
  return [...itemsAt(stop)].sort((a, b) => key(a).localeCompare(key(b)))
}
const whenOf = (item: Item) => {
  if (isOpenVisit(item)) return t('trips.item.sometime')
  // The nights of a stay stand with its stop.
  return item.kind !== 'stay' && item.start_date ? formatWeekday(item.start_date) : ''
}
const toggle = (id: string) => (selected.value = selected.value === id ? null : id)

function move(id: string, to: number) {
  const ids = props.trip.stops.map((s) => s.id)
  const from = ids.indexOf(id)
  if (from < 0 || to < 0 || to >= ids.length || from === to) return
  ids.splice(to, 0, ...ids.splice(from, 1))
  void change((trip, version) => orderStops(trip, version, ids))
}

function drop() {
  if (dragged.value && target.value !== null) {
    const from = props.trip.stops.findIndex((s) => s.id === dragged.value)
    // The target is a gap; removing the stop first shifts the gaps after it.
    move(dragged.value, target.value > from ? target.value - 1 : target.value)
  }
  endDrag()
}

function startDrag(event: DragEvent, id: string) {
  // Some browsers only start a drag that carries data.
  event.dataTransfer?.setData('text/plain', id)
  dragged.value = id
}

/** Also ends a drag given up with Escape, which must not move anything. */
function endDrag() {
  dragged.value = null
  target.value = null
}

function dragOver(event: DragEvent, index: number) {
  if (!dragged.value) return
  event.preventDefault()
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  target.value = event.clientY > box.top + box.height / 2 ? index + 1 : index
}

function setNights(stop: Stop, nights: number) {
  // The stop is read when its turn comes, so quick clicks add up.
  void change((trip, version) => {
    const current = store.trip?.stops.find((s) => s.id === stop.id) ?? stop
    return updateStop(trip, version, stop.id, { ...stopRequest(current), nights: Math.max(1, current.nights + nights) })
  })
}

function openMenu(event: Event, stop: Stop, index: number) {
  menuItems.value = [
    { label: t('trips.stop.addItem'), icon: 'mdi mdi-plus', command: () => emit('addItem', stop) },
    { label: t('trips.stop.edit'), icon: 'mdi mdi-pencil', command: () => emit('editStop', stop) },
    { label: t('trips.stop.moveUp'), icon: 'mdi mdi-arrow-up', disabled: index === 0, command: () => move(stop.id, index - 1) },
    { label: t('trips.stop.moveDown'), icon: 'mdi mdi-arrow-down', disabled: index === props.trip.stops.length - 1, command: () => move(stop.id, index + 1) },
    { separator: true },
    { label: t('common.delete'), icon: 'mdi mdi-delete-outline', command: () => emit('removeStop', stop) },
  ]
  menu.value?.toggle(event)
}

const stopDates = (stop: Stop) =>
  stop.arrives_on
    ? stop.departs_on && stop.departs_on !== stop.arrives_on
      ? `${formatWeekday(stop.arrives_on)} - ${formatWeekday(stop.departs_on)}`
      : formatWeekday(stop.arrives_on)
    : ''
</script>

<template>
  <EmptyState v-if="!trip.stops.length" :message="t('trips.stop.empty')" />
  <div v-else class="route">
    <!-- Dragging is a shortcut for the mouse; the menu of each stop moves it with the keyboard. -->
    <!-- eslint-disable vuejs-accessibility/no-static-element-interactions -->
    <ol class="stops" @drop.prevent="drop">
      <li
        v-for="(stop, index) in trip.stops"
        :key="stop.id"
        :class="{ dragged: dragged === stop.id, before: target === index, behind: target === index + 1 && index === trip.stops.length - 1 }"
        @dragover="dragOver($event, index)"
      >
        <div class="stop" :class="{ selected: selected === stop.id }">
          <span
            class="stop-number"
            :class="{ movable: editable, passing: !stop.nights }"
            :draggable="editable"
            :title="editable ? t('trips.stop.drag') : undefined"
            @dragstart="startDrag($event, stop.id)"
            @dragend="endDrag"
          ><span v-if="!stop.nights" class="mdi mdi-map-marker-outline" aria-hidden="true" />{{ numbers.get(stop.id) }}</span>
          <div class="stop-text">
            <button type="button" class="stop-name" :aria-expanded="selected === stop.id" @click="toggle(stop.id)">
              {{ stop.place.name }}
            </button>
            <small v-if="stopDates(stop)" class="text-muted">{{ stopDates(stop) }}</small>
            <small v-if="stop.arrival_time || stop.departure_time" class="text-muted">
              {{ [formatClock(stop.arrival_time), formatClock(stop.departure_time)].filter(Boolean).join(' - ') }}
            </small>
          </div>
          <small v-if="!stop.nights" class="text-muted">{{ t('trips.stop.passing') }}</small>
          <div v-else class="stop-nights">
            <Button v-if="editable" icon="mdi mdi-minus" text rounded size="small" :disabled="stop.nights < 2" :aria-label="t('trips.stop.fewerNights', { name: stop.place.name })" @click="setNights(stop, -1)" />
            <span>{{ t('trips.nights', stop.nights) }}</span>
            <Button v-if="editable" icon="mdi mdi-plus" text rounded size="small" :aria-label="t('trips.stop.moreNights', { name: stop.place.name })" @click="setNights(stop, 1)" />
          </div>
          <Button v-if="editable" icon="mdi mdi-dots-vertical" text rounded size="small" aria-haspopup="menu" :aria-label="t('trips.stop.details', { name: stop.place.name })" @click="openMenu($event, stop, index)" />
        </div>
        <div v-if="selected === stop.id || itemsAt(stop).some((i) => i.id === selected)" class="stop-body">
          <RichText v-if="stop.note" :text="stop.note" />
          <ItemCard
            v-for="item in rowsAt(stop)"
            :key="item.id"
            :item="item"
            :editable="editable"
            :selected="selected === item.id"
            @select="toggle(item.id)"
            @edit="emit('editItem', item)"
            @remove="emit('removeItem', item)"
            @accept="emit('acceptItem', item)"
          />
        </div>
        <ul v-else-if="itemsAt(stop).length" class="stop-body stop-items">
          <li v-for="item in rowsAt(stop)" :key="item.id">
            <button type="button" class="stop-item" @click="toggle(item.id)">
              <span class="mdi" :class="itemIcon(item)" aria-hidden="true" />
              <span>{{ itemTitle(item) }}</span>
              <small v-if="whenOf(item)" class="text-muted">{{ whenOf(item) }}</small>
            </button>
          </li>
        </ul>
        <div v-if="editable" class="stop-body">
          <Button class="add-visit" size="small" text icon="mdi mdi-plus" :label="t('trips.days.addVisit')" :aria-label="t('trips.stop.addVisit', { name: stop.place.name })" @click="emit('addItem', stop)" />
        </div>
        <div v-if="legAfter.get(stop.id)" class="leg" :class="{ selected: selected === legAfter.get(stop.id)!.id }">
          <span class="mdi" :class="modeIcon(legAfter.get(stop.id)!.mode)" aria-hidden="true" />
          <span class="visually-hidden">{{ t(`trips.route.modes.${legAfter.get(stop.id)!.mode}`) }}</span>
          <span>{{ formatDistance(legAfter.get(stop.id)!.distance_m, trip.distance_unit) }}</span>
          <span v-if="legAfter.get(stop.id)!.duration_s !== null">{{ formatDuration(legAfter.get(stop.id)!.duration_s) }}</span>
          <span v-else-if="legAfter.get(stop.id)!.source === 'straight'">({{ t('trips.route.straight') }})</span>
          <Button v-if="editable" icon="mdi mdi-pencil" text rounded size="small" :aria-label="t('trips.route.edit')" @click="emit('editLeg', legAfter.get(stop.id)!)" />
        </div>
      </li>
    </ol>
    <!-- eslint-enable vuejs-accessibility/no-static-element-interactions -->
    <p v-if="trip.legs.length" class="route-total">
      <strong>{{ t('trips.route.total') }}</strong>
      {{ formatDistance(sum.distance, trip.distance_unit) }}<template v-if="sum.duration">, {{ formatDuration(sum.duration) }}</template>
    </p>
    <Button v-if="editable && unrouted" size="small" outlined icon="mdi mdi-routes" :label="t('trips.route.computeAll')" @click="change(routeLegs)" />
    <Menu ref="menu" :model="menuItems" popup />
  </div>
</template>

<style scoped lang="scss">
.route {
  display: grid;
  justify-items: start;
  gap: var(--space-3);
}

.stops {
  width: 100%;
  padding: 0;
  list-style: none;

  > li {
    border-block: 2px solid transparent;

    &.dragged {
      opacity: 0.5;
    }

    &.before {
      border-top-color: var(--p-primary-500);
    }

    &.behind {
      border-bottom-color: var(--p-primary-500);
    }
  }
}

.stop {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-1);
  border-radius: var(--p-border-radius-md);

  &.selected {
    background: var(--p-highlight-background);
  }
}

.stop-number {
  display: grid;
  flex: none;
  place-items: center;
  width: 2rem;
  height: 2rem;
  color: var(--on-accent);
  font-weight: 800;
  background: var(--p-primary-500);
  border-radius: 50%;

  &.passing {
    color: var(--p-text-muted-color);
    background: none;
  }

  &.movable {
    cursor: grab;
  }
}

.stop-text {
  display: grid;
  flex: 1;
  justify-items: start;
  min-width: 0;
}

.stop-name {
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

.stop-nights {
  display: flex;
  flex: none;
  align-items: center;
  font-size: var(--font-size-sm);
}

.add-visit {
  justify-self: start;
}

.stop-body {
  display: grid;
  justify-items: stretch;
  margin-inline-start: calc(2rem + var(--space-3));
}

.stop-items {
  gap: var(--space-1);
  padding: var(--space-1) 0;
  list-style: none;
}

.stop-item {
  display: grid;
  grid-template-columns: 1.5rem minmax(0, 1fr) auto;
  align-items: baseline;
  gap: var(--space-2);
  width: 100%;
  padding: 0;
  color: var(--p-text-color);
  font: inherit;
  font-size: var(--font-size-sm);
  text-align: start;
  overflow-wrap: anywhere;
  background: none;
  border: 0;
  cursor: pointer;

  .mdi {
    color: var(--p-primary-color);
  }

  &:focus-visible {
    outline: 2px solid var(--p-focus-ring-color);
    outline-offset: 2px;
  }
}

.leg {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 2.25rem;
  margin-inline-start: calc(1rem + var(--space-1));
  padding-inline-start: var(--space-4);
  color: var(--p-text-muted-color);
  font-size: var(--font-size-sm);
  border-inline-start: 2px dashed var(--p-content-border-color);

  &.selected {
    color: var(--p-text-color);
    border-inline-start-color: var(--p-primary-500);
  }
}
</style>
