<script setup lang="ts">
/** A wall time without a date or a zone, kept as `HH:MM`. */
import { computed } from 'vue'

const model = defineModel<string | null>({ required: true })
defineProps<{ inputId: string; disabled?: boolean }>()

const time = computed({
  get: () => model.value?.slice(0, 5) ?? '',
  set: (value: string | undefined) => (model.value = value || null),
})
</script>

<template>
  <InputText :id="inputId" v-model="time" type="time" :disabled="disabled" fluid />
</template>
