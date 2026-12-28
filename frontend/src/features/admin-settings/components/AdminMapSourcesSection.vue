<script setup lang="ts">
/** The map types people choose from. A new one works at once, without a new release. */
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useConfirm } from 'openvue/useconfirm'

import type { Schemas } from '@/core/api/generated'
import { Permission } from '@/core/auth/permissions'
import { useAppToast } from '@/core/composables/useAppToast'
import { useCurrentUserStore } from '@/core/stores/currentUserStore'
import {
  createMapSource,
  deleteMapSource,
  listMapSources,
  orderMapSources,
  updateMapSource,
} from '@/features/admin-settings/api/maps'

type Source = Schemas['MapSourceAdminResponse']
type Form = Required<Schemas['MapSourceRequest']>

const { t } = useI18n()
const toast = useAppToast()
const confirm = useConfirm()
const canWrite = useCurrentUserStore().hasPermission(Permission.WRITE_SETTINGS)
const sources = ref<Source[]>([])
const loaded = ref(false)
const dialog = ref(false)
const saving = ref(false)
const editing = ref<string | null>(null)
const blank = (): Form => ({
  name: '',
  kind: 'raster',
  role: 'base',
  url: '',
  url_dark: '',
  attribution: '',
  max_zoom: 19,
  tile_size: 256,
  api_key: '',
  allows_offline: false,
  enabled: true,
})
const form = ref<Form>(blank())

const kinds = computed(() =>
  (['style', 'raster', 'wms', 'pmtiles'] as const).map((value) => ({ value, label: t(`adminMaps.sources.kinds.${value}`) })),
)
const roles = computed(() => (['base', 'overlay'] as const).map((value) => ({ value, label: t(`adminMaps.sources.roles.${value}`) })))

async function run(action: () => Promise<unknown>) {
  try {
    await action()
    sources.value = await listMapSources()
    loaded.value = true
    return true
  } catch (error) {
    toast.error(error)
    return false
  }
}
onMounted(() => run(async () => undefined))

function open(source: Source | null) {
  editing.value = source?.id ?? null
  form.value = blank()
  if (source) {
    // The form takes over what a request holds, which leaves out the id.
    for (const key of Object.keys(form.value) as (keyof Form)[]) Object.assign(form.value, { [key]: source[key] })
  }
  dialog.value = true
}

async function save() {
  saving.value = true
  // A style document is always a whole map.
  const body = { ...form.value, role: form.value.kind === 'style' ? ('base' as const) : form.value.role }
  const id = editing.value
  if (await run(() => (id ? updateMapSource(id, body) : createMapSource(body)))) dialog.value = false
  saving.value = false
}

function move(index: number, by: number) {
  const ids = sources.value.map((s) => s.id)
  ids.splice(index + by, 0, ...ids.splice(index, 1))
  void run(() => orderMapSources(ids))
}

function remove(source: Source) {
  confirm.require({
    message: t('adminMaps.sources.deleteConfirm', { name: source.name }),
    header: t('common.confirm'),
    acceptProps: { label: t('common.delete'), severity: 'danger' },
    rejectProps: { label: t('common.cancel'), text: true },
    accept: () => void run(() => deleteMapSource(source.id)),
  })
}
</script>

<template>
  <div class="settings-tab">
    <div class="section-head">
      <h2 class="panel-title">{{ t('adminMaps.sources.title') }}</h2>
      <div v-if="canWrite" class="section-actions">
        <Button icon="mdi mdi-plus" :label="t('adminMaps.sources.add')" :disabled="!loaded" @click="open(null)" />
      </div>
    </div>
    <p class="hint">{{ t('adminMaps.sources.hint') }}</p>
    <ul class="source-list">
      <li v-for="(source, index) in sources" :key="source.id">
        <span class="source-text">
          <strong>{{ source.name }}</strong>
          <small class="text-muted">{{ t(`adminMaps.sources.kinds.${source.kind}`) }} | {{ t(`adminMaps.sources.roles.${source.role}`) }}</small>
          <small class="text-muted source-url">{{ source.url }}</small>
        </span>
        <Tag v-if="!source.enabled" severity="secondary" :value="t('adminMaps.sources.off')" />
        <span v-if="canWrite" class="row-actions">
          <Button icon="mdi mdi-arrow-up" text rounded :disabled="index === 0" :aria-label="t('adminMaps.sources.moveUp', { name: source.name })" @click="move(index, -1)" />
          <Button icon="mdi mdi-arrow-down" text rounded :disabled="index === sources.length - 1" :aria-label="t('adminMaps.sources.moveDown', { name: source.name })" @click="move(index, 1)" />
          <Button icon="mdi mdi-pencil" text rounded :aria-label="`${t('common.edit')} ${source.name}`" @click="open(source)" />
          <Button icon="mdi mdi-delete-outline" text rounded severity="danger" :aria-label="`${t('common.delete')} ${source.name}`" @click="remove(source)" />
        </span>
      </li>
    </ul>

    <Dialog v-model:visible="dialog" modal :header="editing ? t('adminMaps.sources.edit') : t('adminMaps.sources.add')" class="source-dialog">
      <form class="source-form" @submit.prevent="save">
        <div class="form-grid">
          <div class="field">
            <label for="source-name">{{ t('adminMaps.sources.name') }}</label>
            <InputText id="source-name" v-model="form.name" required maxlength="100" fluid />
          </div>
          <div class="field">
            <label id="source-kind-label" for="source-kind">{{ t('adminMaps.sources.kind') }}</label>
            <Select id="source-kind" v-model="form.kind" :options="kinds" option-label="label" option-value="value" aria-labelledby="source-kind-label" fluid />
          </div>
        </div>
        <div class="field">
          <label for="source-url">{{ t('adminMaps.sources.url') }}</label>
          <InputText id="source-url" v-model="form.url" required maxlength="2048" placeholder="https://" fluid />
          <!-- The hints hold braces of their own, which the message syntax would read as placeholders. -->
          <small class="field-hint">{{ t(`adminMaps.sources.urlHints.${form.kind}`, { z: '{z}', x: '{x}', y: '{y}', 'bbox-epsg-3857': '{bbox-epsg-3857}' }) }}</small>
        </div>
        <div class="field">
          <label for="source-dark">{{ t('adminMaps.sources.urlDark') }}</label>
          <InputText id="source-dark" v-model="form.url_dark" maxlength="2048" fluid />
        </div>
        <div class="field">
          <label for="source-key">{{ t('adminMaps.sources.apiKey') }}</label>
          <InputText id="source-key" v-model="form.api_key" maxlength="500" autocomplete="off" fluid />
          <small class="field-hint">{{ t('adminMaps.sources.apiKeyHint', { key: '{key}' }) }}</small>
        </div>
        <div class="field">
          <label for="source-attribution">{{ t('adminMaps.sources.attribution') }}</label>
          <InputText id="source-attribution" v-model="form.attribution" :required="form.kind !== 'style'" maxlength="1000" fluid />
          <small class="field-hint">{{ t('adminMaps.sources.attributionHint') }}</small>
        </div>
        <div v-if="form.kind !== 'style'" class="form-grid">
          <div class="field">
            <label id="source-role-label" for="source-role">{{ t('adminMaps.sources.role') }}</label>
            <Select id="source-role" v-model="form.role" :options="roles" option-label="label" option-value="value" aria-labelledby="source-role-label" fluid />
          </div>
          <div class="field">
            <label for="source-zoom">{{ t('adminMaps.sources.maxZoom') }}</label>
            <InputNumber v-model="form.max_zoom" input-id="source-zoom" :min="1" :max="24" fluid />
          </div>
          <div class="field">
            <label id="source-size-label" for="source-size">{{ t('adminMaps.sources.tileSize') }}</label>
            <Select id="source-size" v-model="form.tile_size" :options="[256, 512]" aria-labelledby="source-size-label" fluid />
          </div>
        </div>
        <div class="toggle-field">
          <ToggleSwitch v-model="form.enabled" input-id="source-enabled" />
          <label for="source-enabled">{{ t('adminMaps.sources.enabled') }}</label>
        </div>
        <div class="field">
          <div class="toggle-field">
            <ToggleSwitch v-model="form.allows_offline" input-id="source-offline" />
            <label for="source-offline">{{ t('adminMaps.sources.allowsOffline') }}</label>
          </div>
          <small class="field-hint">{{ t('adminMaps.sources.allowsOfflineHint') }}</small>
        </div>
        <div class="dialog-actions">
          <Button type="button" text :label="t('common.cancel')" @click="dialog = false" />
          <Button type="submit" :label="t('common.save')" :loading="saving" />
        </div>
      </form>
    </Dialog>
  </div>
</template>

<style scoped lang="scss">
.source-list {
  padding: 0;
  list-style: none;

  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    padding-block: var(--space-2);
    border-bottom: 1px solid var(--p-content-border-color);
  }
}

.source-text {
  display: grid;
  flex: 1 1 14rem;
  min-width: 0;
}

.source-url {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.source-dialog {
  width: min(var(--dialog-width-md), 100vw);
}

.source-form {
  display: grid;
  gap: var(--space-4);
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}
</style>
