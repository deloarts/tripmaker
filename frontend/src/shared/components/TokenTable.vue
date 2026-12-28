<script setup lang="ts">
/**
 * Access tokens on the shared management table: personal ones on the account
 * page and API keys in the admin area. The owner loads them and revokes the
 * one a row's menu names; the secret itself is never part of the list.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MenuItem } from 'openvue/menuitem'

import ResourceTable, { type ResourceTableColumn } from '@/shared/components/resource-view/ResourceTable.vue'
import { matchesText } from '@/shared/composables/tableText'
import { useResourceTable } from '@/shared/composables/useResourceTable'
import { formatDateTime } from '@/core/utils/dates'

interface AccessToken {
  id: string
  name: string
  token_prefix: string
  permissions: string[]
  expires_at: string | null
  last_used_at: string | null
}

const props = withDefaults(
  defineProps<{
    /** Names the table for the rows per page kept on the device. */
    tableKey: string
    tokens: readonly AccessToken[]
    loading?: boolean
  }>(),
  { loading: false },
)
const emit = defineEmits<{ revoke: [id: string] }>()

const { t } = useI18n()
const table = useResourceTable(props.tableKey, { q: 'string' })
const filtered = computed(() =>
  props.tokens.filter((token) => matchesText(table.filters.q, token.name, token.token_prefix)),
)
const columns = computed<ResourceTableColumn[]>(() => [
  { field: 'name', header: t('common.name'), filter: true },
  { field: 'token_prefix', header: t('tokens.prefix') },
  {
    field: 'permissions',
    header: t('tokens.permissions'),
    sortField: (token: AccessToken) => token.permissions.join(', '),
  },
  { field: 'expires_at', header: t('tokens.expires') },
  { field: 'last_used_at', header: t('account.lastUsed') },
])
const menu = (token: AccessToken): MenuItem[] => [
  { label: t('tokens.revoke'), icon: 'mdi mdi-delete-outline', command: () => emit('revoke', token.id) },
]
</script>

<template>
  <ResourceTable
    :state="table"
    :value="filtered"
    :columns="columns"
    :loading="loading"
    :fill="false"
    :menu="menu"
    :empty-message="t('tokens.none')"
    empty-icon="mdi mdi-key-outline"
  >
    <template #filter-name>
      <InputText
        v-model="table.filters.q"
        :placeholder="t('tableFilters.search')"
        :aria-label="t('tableFilters.filterBy', { column: t('common.name') })"
        size="small"
        fluid
      />
    </template>
    <template #body-token_prefix="{ data }"><code>{{ data.token_prefix }}...</code></template>
    <template #body-permissions="{ data }">
      <Tag v-for="p in data.permissions" :key="p" :value="p" severity="secondary" class="perm" />
    </template>
    <template #body-expires_at="{ data }">{{ formatDateTime(data.expires_at) }}</template>
    <template #body-last_used_at="{ data }">{{ formatDateTime(data.last_used_at) }}</template>
    <template #phone="{ data }">
      {{ data.token_prefix }}... | {{ t('tokens.expires') }} {{ formatDateTime(data.expires_at) }}
    </template>
  </ResourceTable>
</template>

<style scoped lang="scss">
.perm {
  margin: 0 var(--space-1) var(--space-1) 0;
}
</style>
