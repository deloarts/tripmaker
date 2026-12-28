<script setup lang="ts">
/**
 * The feature switches in one place: AI agents, webhooks and public links.
 * The switches in the agents and notifications sections mirror these, so a
 * change here shows there too.
 */
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { getFeatureSettings, saveFeatureSettings } from '@/features/admin-settings/api/settings'
import { useSettingsForm } from '@/features/admin-settings/useSettingsForm'
import type { Schemas } from '@/core/api/generated'
import { Permission } from '@/core/auth/permissions'
import { useAppToast } from '@/core/composables/useAppToast'
import { useCurrentUserStore } from '@/core/stores/currentUserStore'
import { usePublicInfoStore } from '@/core/stores/publicInfoStore'

type Features = Schemas['FeatureSettingsSchema']

const { t } = useI18n()
const toast = useAppToast()
const canWrite = useCurrentUserStore().hasPermission(Permission.WRITE_SETTINGS)
const publicInfo = usePublicInfoStore()

const { form, loaded, adopt, value } = useSettingsForm<Features>(
  { agents: false, webhooks: false, public_links: false },
  () => getFeatureSettings(),
)
const saving = ref(false)
const keys: (keyof Features)[] = ['agents', 'webhooks', 'public_links']

async function save() {
  if (!loaded.value) return
  saving.value = true
  try {
    adopt(await saveFeatureSettings(value()))
    toast.success(t('common.saved'))
    void publicInfo.fetch()
  } catch (err) {
    toast.error(err)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="settings-tab" @submit.prevent="save">
    <h2 class="panel-title">{{ t('adminArea.features.title') }}</h2>
    <p class="hint">{{ t('adminArea.features.hint') }}</p>
    <div class="switches">
      <div v-for="key in keys" :key="key" class="switch">
        <ToggleSwitch v-model="form[key]" :input-id="`feature-${key}`" :disabled="!canWrite || !loaded" />
        <label :for="`feature-${key}`" class="switch-label">
          <span>{{ t(`adminArea.features.${key}`) }}</span>
          <small class="field-hint">{{ t(`adminArea.features.${key}Hint`) }}</small>
        </label>
      </div>
    </div>
    <div v-if="canWrite">
      <Button type="submit" :label="t('common.save')" icon="mdi mdi-content-save" :loading="saving" :disabled="!loaded" />
    </div>
  </form>
</template>

<style scoped lang="scss">
.switches {
  display: grid;
  gap: var(--space-3);
}

.switch {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
}

.switch-label {
  display: grid;
}
</style>
