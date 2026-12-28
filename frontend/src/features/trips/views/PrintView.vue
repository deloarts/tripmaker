<script setup lang="ts">
/** The itinerary, ready for paper or a PDF. */
import { computed, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import PrintableTrip from '@/features/trips/components/PrintableTrip.vue'
import { useTripStore } from '@/features/trips/tripStore'
import ContentCard from '@/shared/components/ContentCard.vue'
import EmptyState from '@/shared/components/EmptyState.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const store = useTripStore()
const id = computed(() => String(route.params.id))
const notes = ref(true)
const confirmations = ref(true)

void store.open(id.value)
onBeforeUnmount(store.close)
const print = () => window.print()
</script>

<template>
  <div class="print-page">
    <div class="print-tools">
      <Button text icon="mdi mdi-arrow-left" :label="t('trips.print.back')" @click="router.push({ name: 'trip', params: { id } })" />
      <div class="toggle-field">
        <ToggleSwitch v-model="notes" input-id="print-notes" />
        <label for="print-notes">{{ t('trips.print.notes') }}</label>
      </div>
      <div class="toggle-field">
        <ToggleSwitch v-model="confirmations" input-id="print-confirmations" />
        <label for="print-confirmations">{{ t('trips.print.confirmations') }}</label>
      </div>
      <Button icon="mdi mdi-printer-outline" :label="t('trips.print.print')" :disabled="!store.trip" @click="print" />
    </div>
    <EmptyState v-if="store.missing" :message="store.missing === 'not_found' ? t('trips.notFound') : t('trips.failed')" />
    <ContentCard v-else-if="store.trip" class="print-sheet">
      <PrintableTrip :trip="store.trip" :notes="notes" :confirmations="confirmations" />
    </ContentCard>
    <Skeleton v-else height="30rem" />
  </div>
</template>

<style scoped lang="scss">
.print-page {
  display: grid;
  gap: var(--space-4);
}

.print-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-4);
}

@media print {
  .print-tools {
    display: none;
  }

  .print-sheet {
    padding: 0;
    border: 0;
  }
}
</style>
