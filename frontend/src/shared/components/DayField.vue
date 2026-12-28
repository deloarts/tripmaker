<script setup lang="ts">
/** A date without a time, kept as the `YYYY-MM-DD` text the API takes and shown in the instance's date format. */
import { computed } from 'vue'

import { isoDate, parseIsoDate } from '@/core/utils/calendarDates'

const model = defineModel<string | null>({ required: true })
defineProps<{ inputId: string; disabled?: boolean; min?: string | null; invalid?: boolean }>()

const date = computed({
  get: () => (model.value ? parseIsoDate(model.value) : null),
  set: (value) => (model.value = value ? isoDate(value) : null),
})
</script>

<template>
  <DatePicker
    v-model="date"
    :input-id="inputId"
    :min-date="min ? parseIsoDate(min) : undefined"
    :disabled="disabled"
    :invalid="invalid"
    show-icon
    icon-display="input"
    show-button-bar
    fluid
  />
</template>
