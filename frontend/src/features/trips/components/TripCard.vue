<script setup lang="ts">
/**
 * A trip on the trips page and the home page. The whole card opens the trip;
 * the link is its title, spread over the card, since the credit of a map on it
 * is a link of its own.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { countryName, formatSpan } from '@/features/trips/format'
import { dayCount } from '@/features/trips/itinerary'
import type { TripSummary } from '@/features/trips/types'
import { imageUrl } from '@/shared/api/files'
import UserAvatar from '@/shared/components/UserAvatar.vue'
import TripMap from '@/shared/map/TripMap.vue'
import type { MapLine, MapMarker } from '@/shared/map/types'

const props = defineProps<{
  trip: TripSummary
  onDevice?: boolean
  /** Shows the bases on a map when the trip has no picture. For one card on a page, as every map is costly. */
  withMap?: boolean
}>()
const { t } = useI18n()
const markers = computed<MapMarker[]>(() =>
  props.trip.stops.map(({ name, lat, lon }, index) => ({ id: String(index), lat, lon, label: name, icon: 'mdi-map-marker-outline', tone: 'stop' })),
)
const lines = computed<MapLine[]>(() => [{ id: 'route', points: props.trip.stops.map(({ lat, lon }) => [lon, lat]), dashed: true }])
</script>

<template>
  <article class="trip-card">
    <img v-if="trip.cover_file_id" :src="imageUrl(trip.cover_file_id)" alt="" loading="lazy" class="trip-cover" />
    <div v-else-if="withMap && trip.stops.length" class="trip-cover">
      <TripMap :markers="markers" :lines="lines" still>
        <template #fallback>
          <span class="trip-cover trip-cover--none"><span class="mdi mdi-map-outline" aria-hidden="true" /></span>
        </template>
      </TripMap>
    </div>
    <span v-else class="trip-cover trip-cover--none"><span class="mdi mdi-map-outline" aria-hidden="true" /></span>
    <div class="trip-text">
      <RouterLink :to="{ name: 'trip', params: { id: trip.id } }" class="trip-title">{{ trip.title }}</RouterLink>
      <span>{{ formatSpan(trip.first_day, trip.last_day) }}</span>
      <small class="text-muted">
        <template v-if="dayCount(trip)">{{ t('trips.dayCount', dayCount(trip)) }}</template>
      </small>
      <small v-if="trip.countries.length" class="text-muted">{{ trip.countries.map(countryName).join(', ') }}</small>
      <span class="trip-foot">
        <Tag v-if="trip.draft" :value="t('trips.draft')" severity="info" />
        <Tag v-if="onDevice" :value="t('trips.offlineTag')" severity="secondary" />
        <Tag v-if="trip.role && trip.visibility === 'instance'" :value="t('trips.openTag')" icon="mdi mdi-eye-outline" severity="secondary" />
        <span v-if="trip.members.length > 1 || !trip.role" class="trip-people">
          <UserAvatar v-for="member in trip.members.slice(0, 5)" :key="member.id" v-tooltip.top="member.name" :name="member.name" :avatar-id="member.avatar_file_id" />
        </span>
      </span>
    </div>
  </article>
</template>

<style scoped lang="scss">
.trip-card {
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--p-text-color);
  background: var(--p-content-background);
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-content-border-radius);

  &:has(.trip-title:focus-visible) {
    outline: 2px solid var(--p-focus-ring-color);
    outline-offset: 2px;
  }
}

@media (hover: hover) {
  .trip-card:hover {
    box-shadow: var(--shadow-lg);
  }
}

.trip-cover {
  width: 100%;
  aspect-ratio: 16 / 8;
  object-fit: cover;
}

.trip-cover--none {
  aspect-ratio: 16 / 5;
  display: grid;
  place-items: center;
  color: var(--p-primary-color);
  background: var(--p-highlight-background);

  .mdi {
    font-size: var(--font-size-4xl);
  }
}

.trip-text {
  display: grid;
  gap: var(--space-1);
  padding: var(--space-3) var(--space-4) var(--space-4);
}

.trip-title {
  color: var(--p-text-color);
  font-size: var(--font-size-lg);
  font-weight: 700;
  overflow-wrap: anywhere;
  outline: none;

  // Above the map and its pins, below its credit.
  &::after {
    position: absolute;
    inset: 0;
    z-index: 1;
    content: '';
  }
}

.trip-foot,
.trip-people {
  display: flex;
  align-items: center;
  gap: var(--space-1);
}

.trip-people {
  --avatar-size: 1.7rem;

  // The names show when the pointer is on an avatar.
  position: relative;
  z-index: 2;
}
</style>
