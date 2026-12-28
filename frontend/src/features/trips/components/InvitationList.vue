<script setup lang="ts">
/** Invitations waiting for an answer. */
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import { useAppToast } from '@/core/composables/useAppToast'
import { acceptInvitation, declineInvitation, listInvitations } from '@/features/trips/api/trips'
import { formatSpan } from '@/features/trips/format'
import type { Invitation } from '@/features/trips/types'

const { t } = useI18n()
const router = useRouter()
const toast = useAppToast()
const invitations = ref<Invitation[]>([])

onMounted(async () => {
  // Without an answer there is simply nothing to show here.
  invitations.value = await listInvitations().catch(() => [])
})

async function answer(invitation: Invitation, join: boolean) {
  try {
    if (join) {
      await acceptInvitation(invitation.trip_id)
      await router.push({ name: 'trip', params: { id: invitation.trip_id } })
    } else {
      await declineInvitation(invitation.trip_id)
      invitations.value = invitations.value.filter((i) => i !== invitation)
    }
  } catch (error) {
    toast.error(error)
  }
}
</script>

<template>
  <section v-if="invitations.length" class="invitations">
    <h2 class="panel-title">{{ t('trips.invitation.title') }}</h2>
    <Message v-for="invitation in invitations" :key="invitation.trip_id" severity="info">
      <p>{{ t('trips.invitation.text', { name: invitation.invited_by, title: invitation.title }) }}</p>
      <small>{{ formatSpan(invitation.first_day, invitation.last_day) }} | {{ t(`trips.role.${invitation.role}`) }}</small>
      <div class="invitation-actions">
        <Button size="small" :label="t('trips.invitation.accept')" @click="answer(invitation, true)" />
        <Button size="small" text :label="t('trips.invitation.decline')" @click="answer(invitation, false)" />
      </div>
    </Message>
  </section>
</template>

<style scoped lang="scss">
.invitations {
  display: grid;
  gap: var(--space-2);
}

.invitation-actions {
  display: flex;
  gap: var(--space-2);
  margin-top: var(--space-2);
}
</style>
