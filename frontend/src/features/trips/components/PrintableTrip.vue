<script setup lang="ts">
/** The itinerary as a document: the days in order with everything one needs on the way. */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { formatClock, formatDistance, formatDuration, formatSpan, formatWeekday, itemTitle, momentTitle } from '@/features/trips/format'
import { ideas, itinerary, totals, type Day, type DayEntry, type Travel } from '@/features/trips/itinerary'
import type { Item, Stop, Trip } from '@/features/trips/types'
import { openVisitsAt } from '@/features/trips/visits'
import RichText from '@/shared/components/richText/RichText.vue'

const props = defineProps<{ trip: Trip; notes: boolean; confirmations: boolean }>()
const { t } = useI18n()
const days = computed(() => itinerary(props.trip))
const open = computed(() => ideas(props.trip.items))
const sum = computed(() => totals(props.trip.legs))

function textOf(entry: DayEntry): string {
  if (entry.type === 'transfer') {
    const distance = formatDistance(entry.distance_m, props.trip.distance_unit)
    return `${t('trips.route.legTitle', { from: entry.from.name, to: entry.to.name })} (${t('trips.days.beeline', { distance })})`
  }
  return momentTitle(entry.item, entry.end)
}
const ticketNumber = (ticket: Travel['ticket']) =>
  props.confirmations && ticket && 'booking' in ticket && ticket.booking?.confirmation
    ? t('trips.print.booking', { number: ticket.booking.confirmation })
    : ''
function wayText({ leg, from, to, ticket }: Travel): string {
  const length = [formatDistance(leg.distance_m, props.trip.distance_unit), formatDuration(leg.duration_s), ticket?.title, ticketNumber(ticket)].filter(Boolean).join(', ')
  return `${t(`trips.route.modes.${leg.mode}`)}: ${t('trips.route.legTitle', { from: from.place.name, to: to.place.name })} (${length})`
}
const itemOf = (entry: DayEntry) => (entry.type === 'item' && !entry.end ? (entry.item as Item) : null)

/** Where something is; a ride names both of its ends. */
function whereOf({ place, end_place: end }: Item): string {
  if (place && end) return t('trips.route.legTitle', { from: place.name, to: end.name })
  return [place?.name, place?.address].filter(Boolean).join(', ')
}
/** When something begins, and for a ride of one day also when it arrives. */
function timeOf(entry: DayEntry): string {
  const item = itemOf(entry)
  const arrives = item?.kind === 'transport' && item.end_date === item.start_date ? item.end_time : null
  return [entry.time, arrives].filter(Boolean).map(formatClock).join(' - ')
}

type Row = DayEntry | { type: 'arrival'; key: string; stop: Stop }

const isRide = (entry: DayEntry | undefined) => entry?.type === 'item' && entry.item.kind === 'transport'

/**
 * The day in the order it happens. No way leads to the first base of a trip,
 * so one arrives there after the first ride of that day and its connections.
 */
function rowsOf(day: Day): Row[] {
  const arrivals = day.arrivals.map((stop): Row => ({ type: 'arrival', key: stop.id, stop: stop as Stop }))
  let after = day.travel.length ? 0 : day.entries.findIndex(isRide) + 1
  while (after && isRide(day.entries[after])) after += 1
  return [...day.entries.slice(0, after), ...arrivals, ...day.entries.slice(after)]
}
</script>

<template>
  <article class="itinerary">
    <header>
      <h1>{{ trip.title }}</h1>
      <p>{{ formatSpan(trip.first_day, trip.last_day) }} <template v-if="sum.distance"> | {{ formatDistance(sum.distance, trip.distance_unit) }}</template><template v-if="sum.duration">, {{ formatDuration(sum.duration) }}</template></p>
      <p v-if="trip.description" class="multiline">{{ trip.description }}</p>
    </header>
    <section v-for="(day, index) in days" :key="day.number" class="print-day">
      <h2>{{ t('trips.days.day', { n: day.number }) }} <template v-if="day.date"> | {{ formatWeekday(day.date) }}</template><template v-if="day.stop"> | {{ day.stop.place.name }}</template></h2>
      <ul>
        <li v-for="way in day.travel.filter((w) => !w.leg.days)" :key="way.leg.id">
          <span class="print-time">{{ formatClock(way.ticket?.start_time ?? way.from.departure_time) }}</span>
          <span>{{ wayText(way) }}</span>
        </li>
        <template v-for="row in rowsOf(day)" :key="row.key">
          <li v-if="row.type === 'arrival'">
            <span class="print-time">{{ formatClock(row.stop.arrival_time) }}</span>
            <div>
              {{ t(day.passing.includes(row.stop) ? 'trips.days.visit' : 'trips.days.arrive', { name: row.stop.place.name }) }}
              <RichText v-if="notes && row.stop.note" :text="row.stop.note" />
              <p v-if="openVisitsAt(trip.items, row.stop.id).length">{{ t('trips.days.sometime', { name: row.stop.place.name }) }}: {{ openVisitsAt(trip.items, row.stop.id).map(itemTitle).join(' | ') }}</p>
            </div>
          </li>
          <li v-else>
            <span class="print-time">{{ timeOf(row) }}</span>
            <div>
              <strong>{{ textOf(row) }}</strong>
              <template v-if="itemOf(row)">
                <p v-if="itemOf(row)!.place">{{ whereOf(itemOf(row)!) }}</p>
                <template v-if="confirmations && itemOf(row)!.booking">
                  <p v-if="itemOf(row)!.booking!.confirmation">{{ t('trips.print.booking', { number: itemOf(row)!.booking!.confirmation }) }}</p>
                  <p v-if="itemOf(row)!.booking!.contact" class="multiline">{{ itemOf(row)!.booking!.contact }}</p>
                </template>
                <RichText v-if="notes && itemOf(row)!.note" :text="itemOf(row)!.note" />
              </template>
            </div>
          </li>
        </template>
        <li v-for="way in days[index + 1]?.travel.filter((w) => w.leg.days)" :key="way.leg.id">
          <span class="print-time">{{ formatClock(way.ticket?.start_time ?? way.from.departure_time) }}</span>
          <span>{{ wayText(way) }}</span>
        </li>
      </ul>
      <p v-if="day.night" class="print-night">{{ [t('trips.days.night', { name: day.night.place.name }), ...day.stays.map((stay) => stay.title)].join(' | ') }}</p>
    </section>
    <section v-if="open.length" class="print-day">
      <h2>{{ t('trips.tabs.ideas') }}</h2>
      <ul>
        <li v-for="item in open" :key="item.id"><span class="print-time" />{{ itemTitle(item) }}</li>
      </ul>
    </section>
  </article>
</template>

<style scoped lang="scss">
.itinerary {
  display: grid;
  gap: var(--space-4);
}

.multiline {
  white-space: pre-line;
}

.print-day {
  break-inside: avoid;

  h2 {
    font-size: var(--font-size-lg);
    border-bottom: 1px solid var(--p-content-border-color);
  }

  ul {
    padding: 0;
    list-style: none;
  }

  ul li {
    display: grid;
    grid-template-columns: 7rem minmax(0, 1fr);
    padding-block: var(--space-1);
  }
}

.print-time,
.print-night {
  color: var(--p-text-muted-color);
}
</style>
