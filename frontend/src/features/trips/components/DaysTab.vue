<script setup lang="ts">
/**
 * The trip day by day, which is where it is planned: every day holds its
 * visits in their order with the ways between them, and ends at the base one
 * sleeps at. Travel only shows between the days that have any. Everything
 * planned is dragged by its handle, a visit also to another day, or moved with
 * the buttons of the opened card, which also work with a keyboard.
 */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { withEntryAt } from '@/features/trips/dayOrder'
import ItemCard from '@/features/trips/components/ItemCard.vue'
import { formatClock, formatDistance, formatDuration, formatWeekday } from '@/features/trips/format'
import { itinerary, plannedOn, startOf, type Day, type ItemEntry, type PlannedTrip } from '@/features/trips/itinerary'
import { modeIcon } from '@/features/trips/kinds'
import type { Item, PublicItem, Stop } from '@/features/trips/types'
import { baseOf, isVisit, openVisitsAt, roundOf } from '@/features/trips/visits'
import EmptyState from '@/shared/components/EmptyState.vue'

const selected = defineModel<string | null>('selected', { required: true })
const props = withDefaults(
  defineProps<{
    trip: PlannedTrip & { distance_unit: 'km' | 'mi'; end_date: string | null }
    editable?: boolean
    /** The number of the day whose round the map shows. */
    shownDay?: number | null
    /** The computed road of that round, once somebody asked for it. */
    round?: { distance_m: number; duration_s: number } | null
    canCompute?: boolean
    computing?: boolean
  }>(),
  { editable: false, shownDay: null, round: null, canCompute: false, computing: false },
)
const emit = defineEmits<{
  addItem: [day: string | null, stopId: string | null]
  editItem: [item: Item]
  removeItem: [item: Item]
  acceptItem: [item: Item]
  moveEntry: [entry: ItemEntry, day: Day, index: number]
  editStop: [stop: Stop]
  removeStop: [stop: Stop]
  computeRound: [day: Day]
  /** Without a day the stop goes to the end of the trip. */
  addStop: [day: string | null]
  showDay: [day: Day]
  setStart: []
}>()

const { t } = useI18n()
const days = computed(() => itinerary(props.trip))
const undated = computed(() => !props.trip.first_day || props.trip.stops.some((stop) => !stop.arrives_on))
const toggle = (id: string) => (selected.value = selected.value === id ? null : id)
// Only a trip of one's own is edited, and its items are always whole ones.
const whole = (item: Item | PublicItem) => item as Item
/** The arrival at a stop no leg leads to, such as the first one. */
const arrivalTime = (day: Day) =>
  day.stop && !day.travel.length && day.arrivals.includes(day.stop) ? formatClock(day.stop.arrival_time) : ''
/** Whether nobody has said yet where the night after this day is spent. */
function isOpenNight(day: Day): boolean {
  if (!props.editable || !day.date || day.night || day.underway || day.date === props.trip.end_date) return false
  // A trip of a single day most likely has more to come; otherwise the last day has no night.
  if (!day.stop) return day.date !== props.trip.last_day || day.date === props.trip.first_day
  // The day after holds the way that leads through this night.
  const overnight = days.value[day.number]?.travel.some((way) => way.leg.days > 0)
  return !overnight && !!props.trip.last_day && day.date < props.trip.last_day
}
/** The beds of the night, without one that is the base itself and stands there already. */
const bedsOf = (day: Day) => day.stays.filter((stay) => stay.title !== day.night?.place.name)
/** The visits for any day at a base stand where one arrives there. */
const openVisits = (day: Day) =>
  day.arrivals.map((stop) => ({ stop, items: openVisitsAt<Item | PublicItem>(props.trip.items, stop.id) })).filter(({ items }) => items.length)
/** Whether the entry can go one position up or down, or null when its time forbids it. */
const step = (day: Day, entry: ItemEntry, by: number): number | null => {
  const entries = plannedOn(day)
  const index = entries.indexOf(entry) + by
  return index >= 0 && index < entries.length && withEntryAt(entries, entry, index) ? index : null
}
function moveBy(day: Day, entry: ItemEntry, by: number) {
  const index = step(day, entry, by)
  if (index !== null) emit('moveEntry', entry, day, index)
}

const dragged = ref<ItemEntry | null>(null)
const target = ref<{ day: number; gap: number } | null>(null)

function startDrag(event: DragEvent, entry: ItemEntry) {
  // Some browsers only start a drag that carries data.
  event.dataTransfer?.setData('text/plain', entry.item.id)
  dragged.value = entry
}

/** Also ends a drag given up with Escape, which must not move anything. */
function endDrag() {
  dragged.value = null
  target.value = null
}

const indexIn = (day: Day, entry: ItemEntry | null) => plannedOn(day).findIndex((other) => other.key === entry?.key)
const isStartOfVisit = ({ item, end }: ItemEntry) => !end && isVisit(item)
/** A booking has its date, so only a visit is dragged to another day. */
const accepts = (day: Day, entry: ItemEntry) => !!day.date && (isStartOfVisit(entry) || indexIn(day, entry) >= 0)

function dragOver(event: DragEvent, day: Day) {
  if (!dragged.value || !accepts(day, dragged.value)) {
    target.value = null
    return
  }
  event.preventDefault()
  const cards = [...(event.currentTarget as HTMLElement).querySelectorAll('[data-entry]')]
  const gap = cards.filter((card) => {
    const box = card.getBoundingClientRect()
    return event.clientY > box.top + box.height / 2
  }).length
  target.value = { day: day.number, gap }
}

function drop(day: Day) {
  const entry = dragged.value
  if (entry && target.value?.day === day.number) {
    const from = indexIn(day, entry)
    // The target is a gap; taking the entry out first shifts the gaps after it.
    const { gap } = target.value
    const index = from >= 0 && gap > from ? gap - 1 : gap
    if (index !== from) emit('moveEntry', entry, day, index)
  }
  endDrag()
}
const isTarget = (day: Day, entry: ItemEntry) => target.value?.day === day.number && target.value.gap === indexIn(day, entry)
const isLastTarget = (day: Day, entry: ItemEntry) => {
  const count = plannedOn(day).length
  return target.value?.day === day.number && target.value.gap === count && indexIn(day, entry) === count - 1
}
const times = (from: string | null, to: string | null) => [formatClock(from), formatClock(to)].filter(Boolean).join(' - ')
</script>

<template>
  <EmptyState v-if="!days.length" :message="t('trips.days.empty')" icon="mdi mdi-calendar-blank-outline">
    <template v-if="editable">
      <Button icon="mdi mdi-map-marker-plus-outline" :label="t('trips.days.firstStop')" @click="emit('addStop', null)" />
      <Button outlined :label="t('trips.days.setStart')" @click="emit('setStart')" />
    </template>
  </EmptyState>
  <div v-else class="days-tab">
    <div v-if="undated && editable" class="undated">
      <small class="hint">{{ t('trips.days.undated') }}</small>
      <Button size="small" outlined :label="t('trips.days.setStart')" @click="emit('setStart')" />
    </div>
    <ol class="days">
      <li v-for="day in days" :key="day.number">
        <div v-for="way in day.travel" :key="way.leg.id" class="way">
          <button
            type="button"
            class="travel"
            :class="{ selected: selected === way.leg.id }"
            @click="toggle(way.leg.id)"
          >
            <span class="mdi" :class="modeIcon(way.leg.mode)" aria-hidden="true" />
            <span class="visually-hidden">{{ t(`trips.route.modes.${way.leg.mode}`) }}</span>
            <span class="travel-way">{{ t('trips.route.legTitle', { from: way.from.place.name, to: way.to.place.name }) }}</span>
            <span>{{ [way.ticket ? '' : times(way.from.departure_time, way.to.arrival_time), formatDistance(way.leg.distance_m, trip.distance_unit), formatDuration(way.leg.duration_s)].filter(Boolean).join(' | ') }}</span>
          </button>
          <ItemCard
            v-if="way.ticket"
            :item="way.ticket"
            :editable="editable"
            :selected="selected === way.ticket.id"
            :show-dates="way.leg.days > 0"
            @select="toggle(way.ticket.id)"
            @edit="emit('editItem', whole(way.ticket))"
            @remove="emit('removeItem', whole(way.ticket))"
            @accept="emit('acceptItem', whole(way.ticket))"
          />
        </div>
        <section v-for="{ stop, items } in openVisits(day)" :key="`open-${stop.id}`" class="open-visits">
          <small class="text-muted">{{ t('trips.days.sometime', { name: stop.place.name }) }}</small>
          <div v-for="item in items" :key="item.id" class="entry" :class="{ dragged: dragged?.item.id === item.id }">
            <ItemCard
              :item="item"
              :editable="editable"
              :selected="selected === item.id"
              :show-dates="false"
              @select="toggle(item.id)"
              @edit="emit('editItem', whole(item))"
              @remove="emit('removeItem', whole(item))"
              @accept="emit('acceptItem', whole(item))"
            />
            <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
            <span v-if="editable && day.date" class="mdi mdi-drag-vertical handle" draggable="true" :title="t('trips.days.dragToDay')" @dragstart="startDrag($event, startOf(item))" @dragend="endDrag" />
          </div>
        </section>
        <!-- Dragging is a shortcut for the mouse; the buttons of an opened card move it with the keyboard. -->
        <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
        <section
          class="day"
          :class="{ shown: shownDay === day.number, target: target?.day === day.number }"
          @dragover="dragOver($event, day)"
          @drop.prevent="drop(day)"
        >
          <header class="day-head">
            <button type="button" class="day-title" :title="t('trips.days.show')" :aria-pressed="shownDay === day.number" @click="emit('showDay', day)">
              <strong>{{ t('trips.days.day', { n: day.number }) }}</strong>
              <span v-if="day.date" class="text-muted">{{ formatWeekday(day.date) }}</span>
            </button>
            <Button v-if="editable" icon="mdi mdi-plus" text size="small" :label="t('trips.days.addVisit')" :aria-label="t('trips.days.addHere', { n: day.number })" @click="emit('addItem', day.date, baseOf(day)?.id ?? null)" />
          </header>
          <button v-if="day.stop && !day.night" type="button" class="day-line" :class="{ selected: selected === day.stop.id }" @click="toggle(day.stop.id)">
            <span class="mdi mdi-map-marker-outline" aria-hidden="true" />
            <strong>{{ day.stop.place.name }}</strong>
            <small v-if="arrivalTime(day)" class="text-muted">{{ arrivalTime(day) }}</small>
          </button>
          <p v-else-if="day.underway" class="empty-note">{{ t('trips.days.underway') }}</p>
          <div v-for="stop in day.passing" :key="stop.id" class="passing" :class="{ selected: selected === stop.id }">
            <button type="button" class="day-line" @click="toggle(stop.id)">
              <span class="mdi mdi-map-marker-outline" aria-hidden="true" />
              <strong>{{ stop.place.name }}</strong>
              <small class="text-muted">{{ times(stop.arrival_time, stop.departure_time) || t('trips.stop.passing') }}</small>
            </button>
            <template v-if="editable && selected === stop.id">
              <Button size="small" text icon="mdi mdi-pencil" :label="t('common.edit')" @click="emit('editStop', stop)" />
              <Button size="small" text severity="danger" icon="mdi mdi-delete-outline" :label="t('common.delete')" @click="emit('removeStop', stop)" />
            </template>
          </div>
          <template v-for="entry in day.entries" :key="entry.key">
            <p v-if="entry.type === 'transfer'" class="transfer">
              <span class="mdi" :class="entry.visit ? 'mdi-dots-vertical' : 'mdi-map-marker-distance'" aria-hidden="true" />
              <span :class="entry.visit ? 'visually-hidden' : 'travel-way'">{{ t('trips.route.legTitle', { from: entry.from.name, to: entry.to.name }) }}</span>
              <span>{{ t('trips.days.beeline', { distance: formatDistance(entry.distance_m, trip.distance_unit) }) }}</span>
            </p>
            <div
              v-else
              class="entry"
              :class="{ dragged: dragged?.key === entry.key, before: isTarget(day, entry), behind: isLastTarget(day, entry) }"
              :data-entry="entry.key"
            >
              <ItemCard
                :item="entry.item"
                :ending="entry.end"
                :editable="editable"
                :selected="selected === entry.item.id"
                :show-dates="false"
                @select="toggle(entry.item.id)"
                @edit="emit('editItem', whole(entry.item))"
                @remove="emit('removeItem', whole(entry.item))"
                @accept="emit('acceptItem', whole(entry.item))"
              >
                <template v-if="plannedOn(day).length > 1" #actions>
                  <Button size="small" text icon="mdi mdi-arrow-up" :label="t('trips.days.earlier')" :disabled="step(day, entry, -1) === null" @click="moveBy(day, entry, -1)" />
                  <Button size="small" text icon="mdi mdi-arrow-down" :label="t('trips.days.later')" :disabled="step(day, entry, 1) === null" @click="moveBy(day, entry, 1)" />
                </template>
              </ItemCard>
              <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
              <span v-if="editable && (plannedOn(day).length > 1 || isStartOfVisit(entry))" class="mdi mdi-drag-vertical handle" draggable="true" :title="t(isStartOfVisit(entry) ? 'trips.days.drag' : 'trips.days.dragInDay')" @dragstart="startDrag($event, entry)" @dragend="endDrag" />
            </div>
          </template>
          <p v-if="day.date && !day.entries.length && !day.passing.length" class="empty-note">{{ t('trips.days.free') }}</p>
          <div v-if="shownDay === day.number && roundOf(day) && (round || canCompute)" class="round">
            <template v-if="round">
              <span class="mdi" :class="modeIcon(roundOf(day)!.mode)" aria-hidden="true" />
              <span>{{ t('trips.days.round', { distance: formatDistance(round.distance_m, trip.distance_unit), duration: formatDuration(round.duration_s) }) }}</span>
            </template>
            <Button v-else size="small" text icon="mdi mdi-routes" :label="t('trips.days.computeRound')" :loading="computing" @click="emit('computeRound', day)" />
          </div>
          <footer v-if="day.night || day.stays.length || isOpenNight(day)" class="day-night">
            <button v-if="day.night" type="button" class="day-line" :class="{ selected: selected === day.night.id }" @click="toggle(day.night.id)">
              <span class="mdi mdi-home-map-marker" aria-hidden="true" />
              <span class="visually-hidden">{{ t('trips.days.base') }}</span>
              <strong>{{ day.night.place.name }}</strong>
              <small v-if="arrivalTime(day)" class="text-muted">{{ arrivalTime(day) }}</small>
            </button>
            <div v-else-if="isOpenNight(day)">
              <Button size="small" text icon="mdi mdi-home-map-marker" :label="t('trips.days.chooseStop')" @click="emit('addStop', day.date)" />
            </div>
            <button v-for="stay in bedsOf(day)" :key="stay.id" type="button" class="day-line" @click="toggle(stay.id)">
              <span class="mdi mdi-weather-night" aria-hidden="true" />
              <span class="visually-hidden">{{ t('trips.days.sleep') }}</span>
              <span>{{ stay.title }}</span>
            </button>
          </footer>
        </section>
      </li>
    </ol>
  </div>
</template>

<style scoped lang="scss">
.days-tab {
  display: grid;
  gap: var(--space-3);
}

.undated {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.days {
  display: grid;
  gap: var(--space-2);
  padding: 0;
  list-style: none;
}

.day {
  display: grid;
  gap: var(--space-1);
  padding: var(--space-2) var(--space-3);
  background: var(--p-content-background);
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-content-border-radius);

  &.shown,
  &.target {
    border-color: var(--p-primary-500);
  }
}

.open-visits {
  margin-bottom: var(--space-2);
  padding: var(--space-2) var(--space-3);
  background: var(--p-content-background);
  border: 1px dashed var(--p-content-border-color);
  border-radius: var(--p-content-border-radius);
}

.day-night {
  display: grid;
  justify-items: start;
  gap: var(--space-1);
  margin-top: var(--space-1);
  padding-top: var(--space-2);
  border-top: 1px solid var(--p-content-border-color);
}

.passing,
.round {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.round {
  font-size: var(--font-size-sm);
}

.entry {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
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

.handle {
  align-self: start;
  padding: var(--space-2) var(--space-1);
  color: var(--p-text-muted-color);
  cursor: grab;
}

.day-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.day-title,
.day-line,
.travel {
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
  padding: 0;
  color: var(--p-text-color);
  font: inherit;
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

.day-title {
  flex: 1;
  font-size: var(--font-size-lg);

  .text-muted {
    font-size: var(--font-size-sm);
  }
}

.day-line {
  border-radius: var(--p-border-radius-md);

  &.selected {
    background: var(--p-highlight-background);
  }

  .mdi {
    color: var(--p-text-muted-color);
  }
}

.travel {
  flex-wrap: wrap;
  width: calc(100% - var(--space-4));
  margin-inline-start: var(--space-4);
  padding: var(--space-1) var(--space-3);
  color: var(--p-text-muted-color);
  font-size: var(--font-size-sm);
  border-inline-start: 2px dashed var(--p-content-border-color);

  &.selected {
    color: var(--p-text-color);
    border-inline-start-color: var(--p-primary-500);
  }
}

.travel-way {
  flex: 1;
}

.way {
  margin-bottom: var(--space-2);

  .item-card {
    margin-inline-start: var(--space-4);
  }
}

.transfer {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  padding: var(--space-1) var(--space-2);
  color: var(--p-text-muted-color);
  font-size: var(--font-size-sm);
}
</style>
