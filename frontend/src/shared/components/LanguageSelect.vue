<script setup lang="ts">
/**
 * Picks one of the app's languages, with its label above. It renders nothing
 * while there is only one, since there is nothing to choose then.
 */
import { LOCALES, type LocaleCode } from '@/core/i18n/locales'

const model = defineModel<LocaleCode | null | undefined>({ required: true })
defineProps<{ inputId: string; label: string; disabled?: boolean }>()
</script>

<template>
  <div v-if="LOCALES.length > 1" class="field" data-testid="language-select">
    <label :id="`${inputId}-label`" :for="inputId">{{ label }}</label>
    <Select
      :id="inputId"
      v-model="model"
      :options="LOCALES"
      option-label="name"
      option-value="code"
      :aria-labelledby="`${inputId}-label`"
      :disabled="disabled"
    />
  </div>
</template>
