<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import TokenTable from '@/shared/components/TokenTable.vue'
import TokenCreateDialog, { type TokenForm } from '@/shared/components/TokenCreateDialog.vue'
import { createApiKey, listApiKeys, revokeApiKey, type ApiKey } from '@/features/admin-settings/api/apiKeys'
import { useAppToast } from '@/core/composables/useAppToast'

const { t } = useI18n()
const toast = useAppToast()

const keys = ref<ApiKey[]>([])
const loading = ref(false)
const dialog = ref(false)
const saving = ref(false)
const createdSecret = ref<string | null>(null)

async function load() {
  loading.value = true
  try {
    keys.value = await listApiKeys()
  } finally {
    loading.value = false
  }
}

function open() {
  createdSecret.value = null
  dialog.value = true
}

async function create(form: TokenForm) {
  saving.value = true
  try {
    createdSecret.value = (await createApiKey(form)).token
    await load()
  } catch (err) {
    toast.error(err)
  } finally {
    saving.value = false
  }
}

async function revoke(id: string) {
  try {
    await revokeApiKey(id)
    await load()
  } catch (err) {
    toast.error(err)
  }
}

onMounted(() => {
  load().catch((err: unknown) => toast.error(err))
})
</script>

<template>
  <div class="settings-tab">
    <div class="section-head">
      <h2 class="panel-title">{{ t('adminArea.sections.apiKeys') }}</h2>
      <div class="section-actions">
        <Button :label="t('tokens.createApiKey')" icon="mdi mdi-plus" @click="open" />
      </div>
    </div>
    <p class="hint">{{ t('tokens.apiKeyHint') }}</p>
    <TokenTable table-key="apiKeys" :tokens="keys" :loading="loading" @revoke="revoke" />
    <TokenCreateDialog
      v-model:visible="dialog"
      :title="t('tokens.createApiKey')"
      :saving="saving"
      :created-secret="createdSecret"
      @submit="create"
    />
  </div>
</template>
