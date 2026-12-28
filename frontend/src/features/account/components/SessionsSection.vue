<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MenuItem } from 'openvue/menuitem'

import { endOtherSessions, endSession, listSessions, type Session } from '@/features/account/api/security'
import ResourceTable, { type ResourceTableColumn } from '@/shared/components/resource-view/ResourceTable.vue'
import { useResourceTable } from '@/shared/composables/useResourceTable'
import { useAppToast } from '@/core/composables/useAppToast'
import { formatDateTime } from '@/core/utils/dates'

const { t } = useI18n()
const toast = useAppToast()
const sessions = ref<Session[]>([])

async function load() {
  sessions.value = await listSessions()
}

async function revoke(id: string) {
  try {
    await endSession(id)
    await load()
  } catch (err) {
    toast.error(err)
  }
}

async function revokeOthers() {
  try {
    await endOtherSessions()
    await load()
  } catch (err) {
    toast.error(err)
  }
}

const table = useResourceTable('sessions', {})
const columns = computed<ResourceTableColumn[]>(() => [
  { field: 'user_agent', header: t('account.sessions.device') },
  { field: 'client_ip', header: t('securityLog.address') },
  { field: 'last_seen_at', header: t('account.sessions.lastSeen') },
])
// The session in use ends by signing out.
const menu = (session: Session): MenuItem[] =>
  session.current
    ? []
    : [{ label: t('account.sessions.revoke'), icon: 'mdi mdi-logout', command: () => void revoke(session.id) }]

onMounted(() => {
  load().catch((err: unknown) => toast.error(err))
})
</script>

<template>
  <div class="section">
    <h2 class="panel-title">{{ t('account.sessions.title') }}</h2>
    <ResourceTable
      :state="table"
      :value="sessions"
      :columns="columns"
      :fill="false"
      :default-sort="null"
      :menu="menu"
      empty-icon="mdi mdi-devices"
    >
      <template #body-user_agent="{ data }">
        <span class="agent">{{ data.user_agent }}</span>
        <Tag v-if="data.current" :value="t('account.sessions.current')" severity="success" />
      </template>
      <template #body-last_seen_at="{ data }">{{ formatDateTime(data.last_seen_at) }}</template>
      <template #phone="{ data }">{{ data.client_ip }} | {{ formatDateTime(data.last_seen_at) }}</template>
    </ResourceTable>
    <div>
      <Button
        :label="t('account.sessions.revokeOthers')"
        outlined
        severity="danger"
        :disabled="sessions.length < 2"
        @click="revokeOthers"
      />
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
  margin-right: var(--space-2);
  font-size: var(--font-size-sm);
}
</style>
