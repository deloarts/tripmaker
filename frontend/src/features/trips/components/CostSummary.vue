<script setup lang="ts">
/** The costs of a trip, one row per currency, because nothing is converted. */
import { useI18n } from 'vue-i18n'

import type { Schemas } from '@/core/api/generated'
import { formatMoney } from '@/features/trips/format'

defineProps<{ costs: readonly Schemas['CostResponse'][] }>()
const { t } = useI18n()
</script>

<template>
  <table v-if="costs.length" class="costs">
    <caption class="panel-title">{{ t('trips.booking.costs') }}</caption>
    <thead>
      <tr>
        <th scope="col">{{ t('trips.booking.currency') }}</th>
        <th scope="col">{{ t('trips.booking.total') }}</th>
        <th scope="col">{{ t('trips.booking.booked') }}</th>
        <th scope="col">{{ t('trips.booking.paidSum') }}</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="cost in costs" :key="cost.currency">
        <th scope="row">{{ cost.currency }}</th>
        <td>{{ formatMoney(cost.total, cost.currency) }}</td>
        <td>{{ formatMoney(cost.booked, cost.currency) }}</td>
        <td>{{ formatMoney(cost.paid, cost.currency) }}</td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped lang="scss">
.costs {
  width: 100%;
  border-collapse: collapse;

  caption {
    text-align: start;
  }

  th,
  td {
    padding: var(--space-1);
    text-align: end;
    border-bottom: 1px solid var(--p-content-border-color);
  }

  th:first-child {
    text-align: start;
  }

  thead th {
    color: var(--p-text-muted-color);
    font-size: var(--font-size-xs);
  }
}
</style>
