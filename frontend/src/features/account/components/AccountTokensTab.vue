<script setup lang="ts">
/**
 * The user's personal access tokens for scripts and integrations. Agent
 * tokens (those carrying `use:mcp`) live on the AI agents tab, so this tab
 * neither lists nor creates them.
 */
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import TokenTable from '@/shared/components/TokenTable.vue'
import TokenCreateDialog, { type TokenForm } from '@/shared/components/TokenCreateDialog.vue'
import { createToken, listTokens, revokeToken, type PersonalToken } from '@/features/account/api/account'
import { AGENT_PERMISSION, otherTokens } from '@/features/account/consents'
import { useAppToast } from '@/core/composables/useAppToast'

const { t } = useI18n()
const toast = useAppToast()

const tokens = ref<PersonalToken[]>([])
const dialog = ref(false)
const saving = ref(false)
const createdSecret = ref<string | null>(null)

async function load() {
  tokens.value = otherTokens(await listTokens())
}

function open() {
  createdSecret.value = null
  dialog.value = true
}

async function create(form: TokenForm) {
  saving.value = true
  try {
    createdSecret.value = await createToken(form)
    await load()
  } catch (err) {
    toast.error(err)
  } finally {
    saving.value = false
  }
}

async function revoke(id: string) {
  try {
    await revokeToken(id)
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
    <div class="block-head">
      <h2 class="panel-title">{{ t('tokens.patTitle') }}</h2>
      <Button :label="t('tokens.create')" icon="mdi mdi-plus" @click="open" />
    </div>
    <p class="hint">{{ t('tokens.patHint') }}</p>
    <TokenTable table-key="tokens" :tokens="tokens" @revoke="revoke" />
    <TokenCreateDialog
      v-model:visible="dialog"
      :title="t('tokens.create')"
      :saving="saving"
      :created-secret="createdSecret"
      :exclude-permissions="[AGENT_PERMISSION]"
      @submit="create"
    />
  </div>
</template>

<style scoped lang="scss">
.block-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}
</style>
