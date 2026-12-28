<script setup lang="ts">
/** The public links to a trip: creating, copying and revoking them. */
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useConfirm } from 'openvue/useconfirm'

import { useAppToast } from '@/core/composables/useAppToast'
import { usePublicInfoStore } from '@/core/stores/publicInfoStore'
import { addDays } from '@/core/utils/calendarDates'
import { formatDate } from '@/core/utils/dates'
import { addShare, revokeShare } from '@/features/trips/api/trips'
import { useTripChanges } from '@/features/trips/tripStore'
import type { Trip } from '@/features/trips/types'
import DayField from '@/shared/components/DayField.vue'

const visible = defineModel<boolean>('visible', { required: true })
defineProps<{ trip: Trip }>()

const { t } = useI18n()
const router = useRouter()
const toast = useAppToast()
const confirm = useConfirm()
const change = useTripChanges()
const publicInfo = usePublicInfoStore()
const form = reactive({ until: null as string | null, include_bookings: false, include_costs: false })
const busy = ref(false)
const enabled = computed(() => publicInfo.info?.features.public_links ?? false)

const linkOf = (token: string) =>
  new URL(router.resolve({ name: 'shared-trip', params: { token } }).href, window.location.origin).href

async function create() {
  busy.value = true
  // The chosen day still counts, so the link ends at the next midnight here.
  const expires_at = form.until ? new Date(`${addDays(form.until, 1)}T00:00:00`).toISOString() : null
  const { include_bookings, include_costs } = form
  await change((id, version) => addShare(id, version, { expires_at, include_bookings, include_costs }))
  busy.value = false
}

async function copy(token: string) {
  try {
    await navigator.clipboard.writeText(linkOf(token))
    toast.success(t('trips.share.copied'))
  } catch (error) {
    toast.error(error)
  }
}

function revoke(shareId: string) {
  confirm.require({
    message: t('trips.share.revokeConfirm'),
    header: t('common.confirm'),
    acceptProps: { label: t('common.yes'), severity: 'danger' },
    rejectProps: { label: t('common.cancel'), text: true },
    accept: () => void change((id, version) => revokeShare(id, version, shareId)),
  })
}

const contents = (share: Trip['shares'][number]) =>
  [
    share.include_bookings && t('trips.share.with.bookings'),
    share.include_costs && t('trips.share.with.costs'),
  ]
    .filter(Boolean)
    .join(', ')
</script>

<template>
  <Dialog v-model:visible="visible" modal :header="t('trips.share.title')" class="shares-dialog">
    <div class="shares">
      <p class="hint">{{ enabled ? t('trips.share.hint') : t('trips.share.off') }}</p>
      <p v-if="!trip.shares.length && enabled" class="empty-note">{{ t('trips.share.none') }}</p>
      <ul>
        <li v-for="share in trip.shares" :key="share.id">
          <InputText :model-value="linkOf(share.token)" readonly fluid :aria-label="t('trips.share.title')" @focus="($event.target as HTMLInputElement).select()" />
          <Button icon="mdi mdi-content-copy" text rounded :aria-label="t('trips.share.copy')" @click="copy(share.token)" />
          <Button icon="mdi mdi-link-off" text rounded severity="danger" :aria-label="t('trips.share.revoke')" @click="revoke(share.id)" />
          <small class="text-muted">
            {{ share.expires_at ? t('trips.share.until', { date: formatDate(new Date(Date.parse(share.expires_at) - 1000)) }) : t('trips.share.forever') }}
            {{ contents(share) }}
          </small>
        </li>
      </ul>
      <form v-if="enabled" class="share-form" @submit.prevent="create">
        <div class="field">
          <label for="share-until">{{ t('trips.share.expires') }}</label>
          <DayField v-model="form.until" input-id="share-until" />
          <small class="field-hint">{{ t('trips.share.expiresHint') }}</small>
        </div>
        <div class="toggle-field">
          <ToggleSwitch v-model="form.include_bookings" input-id="share-bookings" />
          <label for="share-bookings">{{ t('trips.share.bookings') }}</label>
        </div>
        <div class="toggle-field">
          <ToggleSwitch v-model="form.include_costs" input-id="share-costs" />
          <label for="share-costs">{{ t('trips.share.costs') }}</label>
        </div>
        <Button type="submit" icon="mdi mdi-link-plus" :label="t('trips.share.create')" :loading="busy" />
      </form>
    </div>
  </Dialog>
</template>

<style scoped lang="scss">
.shares-dialog {
  width: min(var(--dialog-width-sm), 100vw);
}

.shares,
.share-form {
  display: grid;
  gap: var(--space-3);

  ul {
    display: grid;
    gap: var(--space-3);
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;

    small {
      grid-column: 1 / -1;
    }
  }
}
</style>
