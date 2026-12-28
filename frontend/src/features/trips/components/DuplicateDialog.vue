<script setup lang="ts">
/** Copies a trip, for example last year's, into a new one. */
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import { useAppToast } from '@/core/composables/useAppToast'
import { duplicateTrip } from '@/features/trips/api/trips'
import type { Trip } from '@/features/trips/types'
import DayField from '@/shared/components/DayField.vue'

const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{ trip: Trip }>()

const { t } = useI18n()
const router = useRouter()
const toast = useAppToast()
const title = ref('')
const start = ref<string | null>(null)
const busy = ref(false)

watch(visible, (open) => {
  if (!open) return
  title.value = t('trips.duplicate.copyOf', { title: props.trip.title }).slice(0, 200)
  start.value = null
})

async function create() {
  busy.value = true
  try {
    const copy = await duplicateTrip(props.trip.id, title.value.trim(), start.value)
    visible.value = false
    await router.push({ name: 'trip', params: { id: copy.id } })
  } catch (error) {
    toast.error(error)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Dialog v-model:visible="visible" modal :header="t('trips.duplicate.title')" class="duplicate-dialog">
    <form class="duplicate-form" @submit.prevent="create">
      <p class="hint">{{ t('trips.duplicate.hint') }}</p>
      <div class="field">
        <label for="duplicate-title">{{ t('trips.duplicate.name') }}</label>
        <InputText id="duplicate-title" v-model="title" required maxlength="200" fluid />
      </div>
      <div class="field">
        <label for="duplicate-start">{{ t('trips.form.startDate') }}</label>
        <DayField v-model="start" input-id="duplicate-start" />
      </div>
      <Button type="submit" :label="t('trips.duplicate.create')" :loading="busy" :disabled="!title.trim()" />
    </form>
  </Dialog>
</template>

<style scoped lang="scss">
.duplicate-dialog {
  width: min(var(--dialog-width-sm), 100vw);
}

.duplicate-form {
  display: grid;
  gap: var(--space-4);
}
</style>
