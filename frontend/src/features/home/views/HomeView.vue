<script setup lang="ts">
/**
 * The start page. It greets the reader under the instance's name and shows
 * the next trip, what still has to be booked and the free cancellations that
 * run out.
 */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import { Permission } from '@/core/auth/permissions'
import { useCurrentUserStore } from '@/core/stores/currentUserStore'
import { usePublicInfoStore } from '@/core/stores/publicInfoStore'
import InvitationList from '@/features/trips/components/InvitationList.vue'
import TripCard from '@/features/trips/components/TripCard.vue'
import TripDialog from '@/features/trips/components/TripDialog.vue'
import { daysUntil, formatDay, formatLocal, NO_DAY } from '@/features/trips/format'
import { groupTrips } from '@/features/trips/grouping'
import { itemIcon } from '@/features/trips/kinds'
import { useTripList } from '@/features/trips/useTripList'
import ContentCard from '@/shared/components/ContentCard.vue'
import EmptyState from '@/shared/components/EmptyState.vue'

const { t } = useI18n()
const router = useRouter()
const currentUser = useCurrentUserStore()
const publicInfo = usePublicInfoStore()
const { trips, state, load } = useTripList()
const creating = ref(false)
const canCreate = computed(() => currentUser.hasPermission(Permission.WRITE_TRIPS))

// The nickname when the user goes by it, otherwise the first word of the full name.
const firstName = computed(() => {
  const user = currentUser.user
  if (!user) return ''
  return user.show_nickname && user.nickname ? user.nickname : (user.full_name.split(' ')[0] ?? '')
})

const greeting = computed(() => {
  const hour = new Date().getHours()
  const part = hour < 11 ? 'morning' : hour < 18 ? 'day' : 'evening'
  return t(`home.greeting.${part}`, { name: firstName.value })
})

const groups = computed(() => groupTrips(trips.value))
const next = computed(() => groups.value.upcoming[0] ?? null)
const others = computed(() => [...groups.value.upcoming.slice(1), ...groups.value.ideas].slice(0, 3))
const countdown = computed(() => {
  if (!next.value?.first_day) return ''
  const days = daysUntil(next.value.first_day)
  return days < 0 ? t('home.underway') : t('home.countdown', { n: days }, days)
})

/** What still has to be booked by the day it is needed, and cancellations by their deadline. */
const openItems = computed(() =>
  [...groups.value.upcoming, ...groups.value.ideas]
    .flatMap((trip) => trip.open_bookings)
    .map((item) => ({ ...item, due: item.status === 'to_book' ? item.start_date : (item.cancel_until?.slice(0, 10) ?? null) }))
    .sort((a, b) => (a.due ?? NO_DAY).localeCompare(b.due ?? NO_DAY))
    .slice(0, 8),
)
const openTrip = (id: string) => router.push({ name: 'trip', params: { id } })
</script>

<template>
  <div class="home">
    <header>
      <h1>{{ publicInfo.instanceName }}</h1>
      <p class="greeting">{{ greeting }}</p>
    </header>
    <InvitationList v-if="state !== 'device'" />
    <Message v-if="state === 'device'" severity="warn">{{ t('trips.fromDevice') }}</Message>
    <Skeleton v-if="state === 'loading'" height="18rem" />
    <EmptyState v-else-if="state === 'failed'" :message="t('trips.failed')" icon="mdi mdi-cloud-off-outline">
      <Button :label="t('trips.retry')" @click="load" />
    </EmptyState>
    <ContentCard v-else-if="!next && !others.length" as="section">
      <EmptyState :message="t('home.empty')">
        <Button v-if="canCreate" icon="mdi mdi-plus" :label="t('home.newTrip')" @click="creating = true" />
      </EmptyState>
    </ContentCard>
    <div v-else class="home-grid">
      <section v-if="next" class="home-block">
        <h2 class="panel-title">{{ t('home.next') }}</h2>
        <p class="countdown">{{ countdown }}</p>
        <TripCard :trip="next" :with-map="state !== 'device'" />
      </section>
      <section v-if="openItems.length || next" class="home-block">
        <h2 class="panel-title">{{ t('home.open') }}</h2>
        <p v-if="!openItems.length" class="empty-note">{{ t('home.openNone') }}</p>
        <ul class="open-items">
          <li v-for="item in openItems" :key="item.item_id">
            <RouterLink :to="{ name: 'trip', params: { id: item.trip_id }, query: { item: item.item_id } }">
              <span class="mdi" :class="itemIcon(item)" aria-hidden="true" />
              <span class="open-text">
                <strong>{{ item.title }}</strong>
                <small class="text-muted">{{ item.trip_title }}<template v-if="item.start_date"> | {{ formatDay(item.start_date) }}</template></small>
                <small v-if="item.status === 'to_book'">{{ t('home.toBook') }}</small>
                <small v-if="item.cancel_until">{{ t('home.cancelBy', { date: formatLocal(item.cancel_until) }) }}</small>
              </span>
            </RouterLink>
          </li>
        </ul>
      </section>
      <section v-if="others.length" class="home-block home-others">
        <h2 class="panel-title">{{ groups.upcoming.length > 1 ? t('nav.trips') : t('home.ideas') }}</h2>
        <div class="other-trips">
          <TripCard v-for="trip in others" :key="trip.id" :trip="trip" />
        </div>
      </section>
      <div class="home-actions">
        <Button outlined :label="t('home.allTrips')" @click="router.push({ name: 'trips' })" />
        <Button v-if="canCreate && state === 'ready'" icon="mdi mdi-plus" :label="t('home.newTrip')" @click="creating = true" />
      </div>
    </div>
    <TripDialog v-model:visible="creating" @created="openTrip($event.id)" />
  </div>
</template>

<style scoped lang="scss">
.home {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.greeting {
  color: var(--p-text-muted-color);
  font-size: var(--font-size-lg);
}

.home-grid {
  display: grid;
  gap: var(--space-5);
}

.home-block {
  display: grid;
  align-content: start;
  gap: var(--space-2);
}

.countdown {
  font-size: var(--font-size-2xl);
  font-weight: 800;
}

.open-items {
  padding: 0;
  list-style: none;

  a {
    display: grid;
    grid-template-columns: 1.75rem minmax(0, 1fr);
    padding: var(--space-2) 0;
    color: var(--p-text-color);
    border-bottom: 1px solid var(--p-content-border-color);
  }
}

.open-text {
  display: grid;
}

.other-trips {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(17rem, 100%), 1fr));
  gap: var(--space-4);
}

.home-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

@media (min-width: $bp-md) {
  .home-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .home-others,
  .home-actions {
    grid-column: 1 / -1;
  }
}
</style>
