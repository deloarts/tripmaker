<script setup lang="ts">
/**
 * Deletes another user's account for good. The dialog reads what the
 * deletion touches for this user, says how long the backups still hold the
 * data, and deletes only after the admin typed the e-mail address.
 */
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import type { Schemas } from '@/core/api/generated'
import { usersApi } from '@/features/admin-settings/api/users'
import { useAppToast } from '@/core/composables/useAppToast'
import type { UserResponse } from '@/core/types/user'
import { formatDate } from '@/core/utils/dates'

const props = defineProps<{ user: UserResponse | null }>()
const visible = defineModel<boolean>('visible', { required: true })
const emit = defineEmits<{ deleted: [] }>()

const { t } = useI18n()
const toast = useAppToast()

const impact = ref<Schemas['AccountDeletionImpact'] | null>(null)
const typed = ref('')
const loading = ref(false)
const deleting = ref(false)

const ready = computed(
  () => !!impact.value && !!props.user && typed.value.trim().toLowerCase() === props.user.email.toLowerCase(),
)

/** A date-only string as a local date, so no time zone moves it a day. */
function localDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
}

watch(visible, async (open) => {
  if (!open || !props.user) return
  impact.value = null
  typed.value = ''
  loading.value = true
  try {
    impact.value = await usersApi.deletionImpact(props.user.id)
  } catch (err) {
    toast.error(err)
    visible.value = false
  } finally {
    loading.value = false
  }
})

async function remove() {
  const user = props.user
  if (!user || !ready.value) return
  deleting.value = true
  try {
    await usersApi.remove(user.id)
    toast.success(t('userDeletion.deleted', { name: user.full_name }))
    visible.value = false
    emit('deleted')
  } catch (err) {
    toast.error(err)
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="t('userDeletion.title', { name: user?.full_name ?? '' })"
    class="deletion-dialog"
  >
    <div v-if="loading" class="hint">{{ t('userDeletion.loading') }}</div>
    <form v-else-if="impact && user" class="deletion" @submit.prevent="remove">
      <section class="block">
        <h3 class="block-title">{{ t('userDeletion.removedTitle') }}</h3>
        <p>{{ t('userDeletion.removed') }}</p>
        <ul class="facts">
          <li v-if="impact.trips_handed_over">
            {{ t('userDeletion.tripsHandedOver', { count: impact.trips_handed_over }, impact.trips_handed_over) }}
          </li>
          <li v-if="impact.trips_deleted">
            {{ t('userDeletion.tripsDeleted', { count: impact.trips_deleted }, impact.trips_deleted) }}
          </li>
          <li>{{ t('userDeletion.securityEvent') }}</li>
        </ul>
      </section>

      <Message v-if="impact.backup_keep_days > 0" severity="warn" :closable="false">
        {{
          t('userDeletion.backups', {
            days: impact.backup_keep_days,
            date: formatDate(localDate(impact.backups_clear_by)),
          })
        }}
      </Message>

      <div class="field">
        <label for="deletion-confirm">{{ t('userDeletion.typeEmail', { email: user.email }) }}</label>
        <InputText id="deletion-confirm" v-model="typed" autocomplete="off" spellcheck="false" fluid />
      </div>

      <div class="dialog-actions">
        <Button type="button" :label="t('common.cancel')" text @click="visible = false" />
        <Button
          type="submit"
          :label="t('userDeletion.delete')"
          icon="mdi mdi-delete-forever"
          severity="danger"
          :disabled="!ready"
          :loading="deleting"
        />
      </div>
    </form>
  </Dialog>
</template>

<style scoped lang="scss">
.deletion-dialog {
  width: min(var(--dialog-width-md), 100vw - 2 * var(--space-4));
}

.deletion {
  display: grid;
  gap: var(--space-4);
}

.block {
  display: grid;
  gap: var(--space-2);

  p {
    margin: 0;
  }
}

.block-title {
  margin: 0;
  font-size: var(--font-size-md);
}

.facts {
  display: grid;
  gap: var(--space-1);
  padding-left: var(--space-4);
  margin: 0;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}
</style>
