<script setup lang="ts">
/**
 * Who sees new trips: only their members or everybody who is signed in, and
 * whether the owners may decide otherwise. Trips that exist keep what they have.
 */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { getPrivacySettings, savePrivacySettings } from '@/features/admin-settings/api/settings'
import { useSettingsForm } from '@/features/admin-settings/useSettingsForm'
import type { Schemas } from '@/core/api/generated'
import { Permission } from '@/core/auth/permissions'
import { useAppToast } from '@/core/composables/useAppToast'
import { useCurrentUserStore } from '@/core/stores/currentUserStore'

type Privacy = Schemas['PrivacySettingsSchema']

const { t } = useI18n()
const toast = useAppToast()
const canWrite = useCurrentUserStore().hasPermission(Permission.WRITE_SETTINGS)

const { form, loaded, adopt, value } = useSettingsForm<Privacy>(
  { default_trip_visibility: 'private', users_may_change_visibility: true },
  () => getPrivacySettings(),
)
const saving = ref(false)
const open = computed({
  get: () => form.value.default_trip_visibility === 'instance',
  set: (on) => (form.value.default_trip_visibility = on ? 'instance' : 'private'),
})

async function save() {
  if (!loaded.value) return
  saving.value = true
  try {
    adopt(await savePrivacySettings(value()))
    toast.success(t('common.saved'))
  } catch (err) {
    toast.error(err)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="settings-tab" @submit.prevent="save">
    <h2 class="panel-title">{{ t('adminArea.privacy.title') }}</h2>
    <p class="hint">{{ t('adminArea.privacy.hint') }}</p>
    <div class="switches">
      <div class="switch">
        <ToggleSwitch v-model="open" input-id="privacy-default" :disabled="!canWrite || !loaded" />
        <label for="privacy-default" class="switch-label">
          <span>{{ t('adminArea.privacy.open') }}</span>
          <small class="field-hint">{{ t('adminArea.privacy.openHint') }}</small>
        </label>
      </div>
      <div class="switch">
        <ToggleSwitch v-model="form.users_may_change_visibility" input-id="privacy-choice" :disabled="!canWrite || !loaded" />
        <label for="privacy-choice" class="switch-label">
          <span>{{ t('adminArea.privacy.choice') }}</span>
          <small class="field-hint">{{ t('adminArea.privacy.choiceHint') }}</small>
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
