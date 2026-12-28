<script setup lang="ts">
/** The bookings of all trips in one table, the next one first. */
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import { useAppToast } from '@/core/composables/useAppToast'
import { listBookings } from '@/features/trips/api/trips'
import { formatDay, formatLocal, formatMoney, formatSpan, itemTitle, NO_DAY } from '@/features/trips/format'
import { itemIcon } from '@/features/trips/kinds'
import type { BookingRow } from '@/features/trips/types'
import PageHeader from '@/shared/components/PageHeader.vue'
import ResourceTable, { type ResourceTableColumn } from '@/shared/components/resource-view/ResourceTable.vue'
import { useResourceTable } from '@/shared/composables/useResourceTable'

const { t } = useI18n()
const router = useRouter()
const toast = useAppToast()
const rows = ref<BookingRow[]>([])
const loading = ref(true)
const archived = ref(false)
const onlyOpen = ref(false)
const table = useResourceTable('bookings', {})

const shown = computed(() =>
  rows.value
    .filter((row) => !onlyOpen.value || row.booking.status === 'to_book')
    // Flat values, so the table can sort by them; bookings without a day go last.
    .map((row) => ({
      ...row,
      when: row.start_date ?? NO_DAY,
      status: row.booking.status,
      price: Number(row.booking.price ?? 0),
    })),
)
const columns = computed<ResourceTableColumn[]>(() => [
  { field: 'when', header: t('trips.booking.when') },
  { field: 'title', header: t('trips.booking.what'), phone: true },
  { field: 'trip_title', header: t('trips.booking.trip') },
  { field: 'place_name', header: t('trips.booking.where') },
  { field: 'status', header: t('trips.booking.statusLabel') },
  { field: 'price', header: t('trips.booking.price') },
])

let sequence = 0

async function load() {
  const current = ++sequence
  loading.value = true
  try {
    const bookings = await listBookings(archived.value)
    if (current === sequence) rows.value = bookings
  } catch (error) {
    if (current === sequence) toast.error(error)
  } finally {
    if (current === sequence) loading.value = false
  }
}
onMounted(load)
watch(archived, load)

const planOf = (row: BookingRow) => ({ name: 'trip', params: { id: row.trip_id }, query: { item: row.item_id } })
const open = (row: BookingRow) => router.push(planOf(row))
const severity = (status: string) => ({ to_book: 'warn', booked: 'success' })[status] ?? 'secondary'
</script>

<template>
  <div class="bookings-page table-page">
    <PageHeader :title="t('trips.bookingsTitle')" />
    <div class="bookings-filters">
      <div class="toggle-field">
        <ToggleSwitch v-model="onlyOpen" input-id="bookings-open" />
        <label for="bookings-open">{{ t('trips.booking.onlyOpen') }}</label>
      </div>
      <div class="toggle-field">
        <ToggleSwitch v-model="archived" input-id="bookings-archived" />
        <label for="bookings-archived">{{ t('trips.booking.includeArchived') }}</label>
      </div>
    </div>
    <ResourceTable
      :state="table"
      :value="shown"
      :columns="columns"
      :loading="loading"
      clickable
      :empty-message="t('trips.booking.noneAll')"
      empty-icon="mdi mdi-ticket-confirmation-outline"
      @row-click="open"
    >
      <template #body-when="{ data }">
        {{ data.start_date ? formatSpan(data.start_date, data.end_date) : '-' }}
      </template>
      <template #body-title="{ data }">
        <RouterLink :to="planOf(data)">
          <span class="mdi" :class="itemIcon(data)" aria-hidden="true" /> {{ itemTitle(data) }}
        </RouterLink>
      </template>
      <template #body-status="{ data }">
        <Tag :value="t(`trips.booking.status.${data.booking.status}`)" :severity="severity(data.booking.status)" />
        <small v-if="data.booking.cancel_until" class="text-muted">
          {{ t('trips.booking.deadline', { date: formatLocal(data.booking.cancel_until) }) }}
        </small>
      </template>
      <template #body-price="{ data }">
        {{ data.booking.price === null ? '' : formatMoney(data.booking.price, data.booking.currency) }}
      </template>
      <template #phone="{ data }">
        {{ formatDay(data.start_date) }} | {{ data.trip_title }} | {{ t(`trips.booking.status.${data.booking.status}`) }}
      </template>
    </ResourceTable>
  </div>
</template>

<style scoped lang="scss">
.bookings-filters {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-5);
  margin-bottom: var(--space-3);
}
</style>
