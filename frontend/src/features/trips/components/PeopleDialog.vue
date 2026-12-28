<script setup lang="ts">
/** Who is part of the trip and what they may do. Only an owner changes it. */
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useConfirm } from 'openvue/useconfirm'

import { useCurrentUserStore } from '@/core/stores/currentUserStore'
import { addMember, changeRole, listGroups, removeMember } from '@/features/trips/api/trips'
import { ROLES } from '@/features/trips/kinds'
import { useTripChanges } from '@/features/trips/tripStore'
import type { Member, Trip, TripRole } from '@/features/trips/types'
import { listDirectory, type DirectoryUser } from '@/shared/api/directory'
import PersonOption from '@/shared/components/PersonOption.vue'
import UserPicker from '@/shared/components/UserPicker.vue'

const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{ trip: Trip; owner: boolean }>()

const { t } = useI18n()
const confirm = useConfirm()
const change = useTripChanges()
const currentUser = useCurrentUserStore()
const people = ref<DirectoryUser[]>([])
const groups = ref<Awaited<ReturnType<typeof listGroups>>>([])
const chosen = ref<string[]>([])
const group = ref<string | null>(null)
const role = ref<TripRole>('editor')
const busy = ref(false)

const roles = computed(() => ROLES.map((value) => ({ value, label: t(`trips.role.${value}`) })))
const members = computed(() => new Set(props.trip.members.map((m) => m.user_id ?? m.group_id)))
const candidates = computed(() => people.value.filter((p) => p.id !== currentUser.user?.id && !members.value.has(p.id)))
const freeGroups = computed(() => groups.value.filter((g) => !members.value.has(g.id)))

watch(visible, async (open) => {
  if (!open || !props.owner) return
  // Without the directory the dialog still shows who is there.
  ;[people.value, groups.value] = await Promise.all([listDirectory().catch(() => []), listGroups().catch(() => [])])
})

async function invite() {
  busy.value = true
  for (const user_id of chosen.value) await change((id, version) => addMember(id, version, { user_id, role: role.value }))
  const group_id = group.value
  if (group_id) await change((id, version) => addMember(id, version, { group_id, role: role.value }))
  chosen.value = []
  group.value = null
  busy.value = false
}

const setRole = (member: Member, next: TripRole) => change((id, version) => changeRole(id, version, member.id, next))

function remove(member: Member) {
  confirm.require({
    message: t('trips.people.removeConfirm', { name: member.name }),
    header: t('common.confirm'),
    acceptProps: { label: t('common.yes'), severity: 'danger' },
    rejectProps: { label: t('common.cancel'), text: true },
    accept: () => void change((id, version) => removeMember(id, version, member.id)),
  })
}
</script>

<template>
  <Dialog v-model:visible="visible" modal :header="t('trips.people.title')" class="people-dialog">
    <div class="people">
      <p class="hint">{{ trip.visibility === 'instance' ? t('trips.people.hintOpen') : t('trips.people.hint') }}</p>
      <ul>
        <li v-for="member in trip.members" :key="member.id">
          <PersonOption v-if="member.user_id" :name="member.name" :avatar-id="member.avatar_file_id" />
          <span v-else><span class="mdi mdi-account-group-outline" aria-hidden="true" /> {{ member.name }}</span>
          <Tag v-if="!member.accepted" :value="t('trips.people.pending')" severity="info" />
          <span class="member-end">
            <Select
              v-if="owner"
              :model-value="member.role"
              :options="roles"
              option-label="label"
              option-value="value"
              size="small"
              :aria-label="t('trips.people.roleOf', { name: member.name })"
              @update:model-value="setRole(member, $event)"
            />
            <span v-else class="text-muted">{{ t(`trips.role.${member.role}`) }}</span>
            <Button v-if="owner && member.user_id !== currentUser.user?.id" icon="mdi mdi-close" text rounded size="small" :aria-label="t('trips.people.remove', { name: member.name })" @click="remove(member)" />
          </span>
        </li>
      </ul>
      <form v-if="owner" class="invite" @submit.prevent="invite">
        <h3 class="panel-title">{{ t('trips.people.invite') }}</h3>
        <div class="field">
          <label id="people-who-label" for="people-who">{{ t('trips.people.who') }}</label>
          <UserPicker v-model="chosen" input-id="people-who" labelledby="people-who-label" :people="candidates" />
        </div>
        <div v-if="freeGroups.length" class="field">
          <label id="people-group-label" for="people-group">{{ t('trips.people.group') }}</label>
          <Select id="people-group" v-model="group" :options="freeGroups" option-label="name" option-value="id" show-clear aria-labelledby="people-group-label" fluid />
        </div>
        <div class="field">
          <label id="people-role-label" for="people-role">{{ t('trips.people.role') }}</label>
          <Select id="people-role" v-model="role" :options="roles" option-label="label" option-value="value" aria-labelledby="people-role-label" fluid />
        </div>
        <Button type="submit" :label="t('trips.people.add')" :loading="busy" :disabled="!chosen.length && !group" />
      </form>
    </div>
  </Dialog>
</template>

<style scoped lang="scss">
.people-dialog {
  width: min(var(--dialog-width-sm), 100vw);
}

.people,
.invite {
  display: grid;
  gap: var(--space-3);

  ul {
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    padding-block: var(--space-1);
  }
}

.member-end {
  display: flex;
  align-items: center;
  margin-inline-start: auto;
}
</style>
