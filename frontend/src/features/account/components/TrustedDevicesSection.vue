<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MenuItem } from 'openvue/menuitem'

import { forgetTrustedDevice, listTrustedDevices, type TrustedDevice } from '@/features/account/api/security'
import ResourceTable, { type ResourceTableColumn } from '@/shared/components/resource-view/ResourceTable.vue'
import { useResourceTable } from '@/shared/composables/useResourceTable'
import { useAppToast } from '@/core/composables/useAppToast'
import { formatDateTime } from '@/core/utils/dates'

const { t } = useI18n()
const toast = useAppToast()
const devices = ref<TrustedDevice[]>([])

async function load() {
  devices.value = await listTrustedDevices()
}

async function revoke(id?: string) {
  try {
    await forgetTrustedDevice(id)
    await load()
  } catch (err) {
    toast.error(err)
  }
}

const table = useResourceTable('trustedDevices', {})
const columns = computed<ResourceTableColumn[]>(() => [
  { field: 'user_agent', header: t('account.sessions.device') },
  { field: 'expires_at', header: t('account.devices.expires') },
])
const menu = (device: TrustedDevice): MenuItem[] => [
  { label: t('account.devices.revoke'), icon: 'mdi mdi-close', command: () => void revoke(device.id) },
]

onMounted(() => {
  load().catch((err: unknown) => toast.error(err))
})
</script>

<template>
  <div class="section">
    <h2 class="panel-title">{{ t('account.devices.title') }}</h2>
    <p class="hint">{{ t('account.devices.hint') }}</p>
    <ResourceTable
      :state="table"
      :value="devices"
      :columns="columns"
      :fill="false"
      :default-sort="null"
      :menu="menu"
      :empty-message="t('account.devices.none')"
      empty-icon="mdi mdi-devices"
    >
      <template #body-user_agent="{ data }"><span class="agent">{{ data.user_agent }}</span></template>
      <template #body-expires_at="{ data }">{{ formatDateTime(data.expires_at) }}</template>
      <template #phone="{ data }">{{ t('account.devices.expires') }} {{ formatDateTime(data.expires_at) }}</template>
    </ResourceTable>
    <div v-if="devices.length > 1">
      <Button :label="t('account.devices.revokeAll')" outlined severity="danger" @click="revoke()" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.section {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.agent {
  font-size: var(--font-size-sm);
}
</style>
