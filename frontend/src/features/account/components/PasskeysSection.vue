<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MenuItem } from 'openvue/menuitem'
import { useConfirm } from 'openvue/useconfirm'

import { listPasskeys, removePasskey, type Passkey } from '@/features/account/api/security'
import ResourceTable, { type ResourceTableColumn } from '@/shared/components/resource-view/ResourceTable.vue'
import { useResourceTable } from '@/shared/composables/useResourceTable'
import { useAppToast } from '@/core/composables/useAppToast'
import { useCurrentUserStore } from '@/core/stores/currentUserStore'
import { formatDateTime } from '@/core/utils/dates'
import { setUpPasskeyOnThisDevice } from '@/shared/auth/passkeySetup'
import { forgetPasskey } from '@/shared/auth/rememberedAccounts'
import { passkeyPromptDismissed, passkeysSupported } from '@/shared/auth/webauthn'

const { t } = useI18n()
const toast = useAppToast()
const confirm = useConfirm()

const passkeys = ref<Passkey[]>([])
const name = ref('')
const busy = ref(false)
const supported = passkeysSupported()
// The system account signs in with its password and code only.
const isSystemUser = computed(() => useCurrentUserStore().user?.is_systemuser ?? false)

async function load() {
  passkeys.value = await listPasskeys()
}

async function add() {
  busy.value = true
  try {
    const user = useCurrentUserStore().user
    if (!user) return
    await setUpPasskeyOnThisDevice(user.id, name.value || 'Passkey')
    name.value = ''
    await load()
    toast.success(t('account.passkeys.added'))
  } catch (err) {
    if (!passkeyPromptDismissed(err)) toast.error(err)
  } finally {
    busy.value = false
  }
}

function remove(passkey: Passkey) {
  confirm.require({
    message: t('account.passkeys.removeConfirm', { name: passkey.name }),
    header: t('common.confirm'),
    acceptProps: { label: t('common.delete'), severity: 'danger' },
    rejectProps: { label: t('common.cancel'), text: true },
    accept: () => {
      void (async () => {
        try {
          await removePasskey(passkey.id)
          forgetPasskey(passkey.id)
          await load()
        } catch (err) {
          toast.error(err)
        }
      })()
    },
  })
}

const table = useResourceTable('passkeys', {})
const columns = computed<ResourceTableColumn[]>(() => [
  { field: 'name', header: t('common.name') },
  { field: 'created', header: t('common.created') },
  { field: 'last_used_at', header: t('account.lastUsed') },
])
const menu = (passkey: Passkey): MenuItem[] => [
  { label: t('common.delete'), icon: 'mdi mdi-delete-outline', command: () => remove(passkey) },
]

onMounted(() => {
  load().catch((err: unknown) => toast.error(err))
})
</script>

<template>
  <div class="section">
    <h2 class="panel-title">{{ t('account.passkeys.title') }}</h2>
    <p class="hint">{{ t('account.passkeys.hint') }}</p>
    <ResourceTable
      :state="table"
      :value="passkeys"
      :columns="columns"
      :fill="false"
      :menu="menu"
      :empty-message="t('account.passkeys.none')"
      empty-icon="mdi mdi-fingerprint"
    >
      <template #body-created="{ data }">{{ formatDateTime(data.created) }}</template>
      <template #body-last_used_at="{ data }">{{ formatDateTime(data.last_used_at) }}</template>
      <template #phone="{ data }">{{ t('account.lastUsed') }} {{ formatDateTime(data.last_used_at) }}</template>
    </ResourceTable>
    <Message v-if="isSystemUser" severity="info" :closable="false">
      {{ t('account.passkeys.systemUser') }}
    </Message>
    <Message v-else-if="!supported" severity="info" :closable="false">
      {{ t('account.passkeys.unsupported') }}
    </Message>
    <form v-else class="add" @submit.prevent="add">
      <InputText v-model="name" :placeholder="t('account.passkeys.namePlaceholder')" :aria-label="t('common.name')" />
      <Button type="submit" :label="t('account.passkeys.add')" icon="mdi mdi-fingerprint" :loading="busy" />
    </form>
  </div>
</template>

<style scoped lang="scss">
.section {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.add {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
}
</style>
