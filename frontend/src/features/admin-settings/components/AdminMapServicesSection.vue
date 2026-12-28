<script setup lang="ts">
/** Which services answer searches and compute routes, their limits, today's use and a test. */
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import type { Schemas } from '@/core/api/generated'
import { Permission } from '@/core/auth/permissions'
import { useAppToast } from '@/core/composables/useAppToast'
import { useCurrentUserStore } from '@/core/stores/currentUserStore'
import { getMapServices, getMapUsage, saveMapServices, testMapServices } from '@/features/admin-settings/api/maps'
import { useSettingsForm } from '@/features/admin-settings/useSettingsForm'

type Services = Schemas['MapServiceSettingsResponse']
type Role = 'geocoder' | 'router' | 'place_finder'

const { t } = useI18n()
const toast = useAppToast()
const canWrite = useCurrentUserStore().hasPermission(Permission.WRITE_SETTINGS)
const { form, loaded, adopt, value } = useSettingsForm<Services>(
  {
    geocoder: null,
    router: null,
    place_finder: null,
    ors_api_key_set: false,
    ors_base_url: null,
    photon_base_url: null,
    valhalla_base_url: null,
    user_requests_per_hour: null,
    requests_per_day: null,
  },
  () => getMapServices(),
)
const editable = computed(() => canWrite && loaded.value)
const saving = ref(false)
const testing = ref(false)
const newKey = ref('')
const usage = ref<Schemas['MapUsageResponse'] | null>(null)
const answers = ref<Schemas['MapServiceTestResponse'] | null>(null)

const options = (values: readonly string[]) => values.map((v) => ({ value: v, label: t(`adminMaps.services.providers.${v}`) }))
const roles = computed(() => [
  { key: 'geocoder' as Role, answer: 'search' as const, label: t('adminMaps.services.geocoder'), options: options(['none', 'openrouteservice', 'photon']) },
  { key: 'router' as Role, answer: 'routes' as const, label: t('adminMaps.services.router'), options: options(['none', 'openrouteservice', 'valhalla']) },
  { key: 'place_finder' as Role, answer: 'places' as const, label: t('adminMaps.services.placeFinder'), options: options(['none', 'openrouteservice']) },
])
const usesOrs = computed(() => roles.value.some((r) => form.value[r.key] === 'openrouteservice'))

async function loadUsage() {
  usage.value = await getMapUsage().catch(() => null)
}
onMounted(loadUsage)

/** Saves the form; `key` is the new key, an empty text to remove it, or null to keep it. */
async function store(key: string | null) {
  if (!loaded.value) return
  saving.value = true
  try {
    const body: Partial<Services> = { ...value() }
    delete body.ors_api_key_set
    adopt(await saveMapServices({ ...body, ors_api_key: key }))
    newKey.value = ''
    answers.value = null
    toast.success(t('common.saved'))
  } catch (error) {
    toast.error(error)
  } finally {
    saving.value = false
  }
}

async function test() {
  testing.value = true
  try {
    answers.value = await testMapServices()
    await loadUsage()
  } catch (error) {
    toast.error(error)
  } finally {
    testing.value = false
  }
}
</script>

<template>
  <form class="settings-tab" @submit.prevent="store(newKey.trim() || null)">
    <h2 class="panel-title">{{ t('adminMaps.services.title') }}</h2>
    <p class="hint">{{ t('adminMaps.services.hint') }}</p>
    <div class="form-grid">
      <div v-for="role in roles" :key="role.key" class="field">
        <label :id="`maps-${role.key}-label`" :for="`maps-${role.key}`">{{ role.label }}</label>
        <Select :id="`maps-${role.key}`" v-model="form[role.key]" :options="role.options" option-label="label" option-value="value" :aria-labelledby="`maps-${role.key}-label`" :disabled="!editable" fluid />
        <small v-if="answers" role="status" :class="{ failed: answers[role.answer] && answers[role.answer] !== 'ok' }">
          {{ answers[role.answer] === 'ok' ? t('adminMaps.services.ok') : (answers[role.answer] ?? t('adminMaps.services.off')) }}
        </small>
      </div>
    </div>
    <div v-if="usesOrs || form.ors_api_key_set" class="form-grid">
      <div class="field">
        <label for="maps-ors-key">{{ t('adminMaps.services.orsKey') }}</label>
        <InputText id="maps-ors-key" v-model="newKey" type="password" autocomplete="off" :disabled="!editable" fluid />
        <small class="field-hint">{{ form.ors_api_key_set ? t('adminMaps.services.orsKeySet') : t('adminMaps.services.orsKeyHint') }}</small>
        <div v-if="form.ors_api_key_set && canWrite">
          <Button type="button" text size="small" severity="danger" :label="t('adminMaps.services.orsKeyRemove')" @click="store('')" />
        </div>
      </div>
      <div class="field">
        <label for="maps-ors-url">{{ t('adminMaps.services.orsUrl') }}</label>
        <InputText id="maps-ors-url" v-model="form.ors_base_url" type="url" :disabled="!editable" fluid />
      </div>
    </div>
    <div class="form-grid">
      <div v-if="form.geocoder === 'photon'" class="field">
        <label for="maps-photon-url">{{ t('adminMaps.services.photonUrl') }}</label>
        <InputText id="maps-photon-url" v-model="form.photon_base_url" type="url" required :disabled="!editable" fluid />
        <small class="field-hint">{{ t('adminMaps.services.photonHint') }}</small>
      </div>
      <div v-if="form.router === 'valhalla'" class="field">
        <label for="maps-valhalla-url">{{ t('adminMaps.services.valhallaUrl') }}</label>
        <InputText id="maps-valhalla-url" v-model="form.valhalla_base_url" type="url" required :disabled="!editable" fluid />
      </div>
      <div class="field">
        <label for="maps-user-limit">{{ t('adminMaps.services.userLimit') }}</label>
        <InputNumber v-model="form.user_requests_per_hour" input-id="maps-user-limit" :min="0" :disabled="!editable" fluid />
        <small class="field-hint">{{ t('adminMaps.services.limitHint') }}</small>
      </div>
      <div class="field">
        <label for="maps-day-limit">{{ t('adminMaps.services.dayLimit') }}</label>
        <InputNumber v-model="form.requests_per_day" input-id="maps-day-limit" :min="0" :disabled="!editable" fluid />
        <small class="field-hint">{{ usage ? t('adminMaps.services.usage', { ...usage }) : '\u00a0' }}</small>
      </div>
    </div>
    <div v-if="canWrite" class="section-actions">
      <Button type="submit" icon="mdi mdi-content-save" :label="t('common.save')" :loading="saving" :disabled="!loaded" />
      <Button type="button" outlined icon="mdi mdi-connection" :label="t('adminMaps.services.test')" :loading="testing" :disabled="!loaded" @click="test" />
    </div>
  </form>
</template>

<style scoped lang="scss">
.failed {
  color: var(--p-red-500);
}
</style>
