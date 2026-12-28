<script setup lang="ts">
/** The photos of the trip, by day. */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useConfirm } from 'openvue/useconfirm'

import { useAppToast } from '@/core/composables/useAppToast'
import { addPhoto, deletePhoto, updatePhoto } from '@/features/trips/api/trips'
import { formatWeekday, NO_DAY } from '@/features/trips/format'
import { useTripChanges } from '@/features/trips/tripStore'
import type { Photo } from '@/features/trips/types'
import { imageUrl, uploadImage } from '@/shared/api/files'
import DayField from '@/shared/components/DayField.vue'
import { pickFiles } from '@/shared/composables/fileTransfer'

const props = defineProps<{ photos: readonly Photo[]; editable: boolean }>()

const { t } = useI18n()
const toast = useAppToast()
const confirm = useConfirm()
const change = useTripChanges()
const uploading = ref(false)
const shown = ref<Photo | null>(null)
const form = ref({ day: null as string | null, caption: '' })

const groups = computed(() => {
  const byDay = new Map<string, Photo[]>()
  for (const photo of props.photos) byDay.set(photo.day ?? '', [...(byDay.get(photo.day ?? '') ?? []), photo])
  // Photos without a day come last.
  return [...byDay].sort(([a], [b]) => (a || NO_DAY).localeCompare(b || NO_DAY))
})

async function add() {
  const files = await pickFiles('image/*', true)
  if (!files.length) return
  uploading.value = true
  try {
    for (const file of files) {
      const stored = await uploadImage(file)
      await change((id, version) => addPhoto(id, version, { file_id: stored.id, day: null, caption: '' }))
    }
  } catch (error) {
    toast.error(error)
  } finally {
    uploading.value = false
  }
}

function open(photo: Photo) {
  form.value = { day: photo.day, caption: photo.caption }
  shown.value = photo
}

async function save() {
  const photo = shown.value
  if (photo && (await change((id, version) => updatePhoto(id, version, photo.id, form.value)))) shown.value = null
}

function remove() {
  const photo = shown.value
  if (!photo) return
  confirm.require({
    message: t('trips.photos.deleteConfirm'),
    header: t('common.confirm'),
    acceptProps: { label: t('common.delete'), severity: 'danger' },
    rejectProps: { label: t('common.cancel'), text: true },
    accept: () => {
      void change((id, version) => deletePhoto(id, version, photo.id)).then((done) => {
        if (done) shown.value = null
      })
    },
  })
}
</script>

<template>
  <div class="photos">
    <p v-if="!photos.length" class="empty-note">{{ t('trips.photos.empty') }}</p>
    <section v-for="[day, list] in groups" :key="day">
      <h3 class="panel-title">{{ day ? formatWeekday(day) : t('trips.photos.noDay') }}</h3>
      <div class="photo-grid">
        <button v-for="photo in list" :key="photo.id" type="button" :aria-label="t('trips.photos.open', { caption: photo.caption })" @click="open(photo)">
          <img :src="imageUrl(photo.file_id)" :alt="photo.caption" loading="lazy" />
        </button>
      </div>
    </section>
    <div v-if="editable">
      <Button size="small" outlined icon="mdi mdi-camera-plus-outline" :label="t('trips.photos.add')" :loading="uploading" @click="add" />
    </div>
    <Dialog :visible="shown !== null" modal :header="shown?.caption || t('trips.tabs.photos')" class="photo-dialog" @update:visible="shown = null">
      <div v-if="shown" class="photo-view">
        <img :src="imageUrl(shown.file_id, 'original')" :alt="shown.caption" />
        <form v-if="editable" class="form-grid" @submit.prevent="save">
          <div class="field">
            <label for="photo-caption">{{ t('trips.photos.caption') }}</label>
            <InputText id="photo-caption" v-model="form.caption" maxlength="500" fluid />
          </div>
          <div class="field">
            <label for="photo-day">{{ t('trips.photos.day') }}</label>
            <DayField v-model="form.day" input-id="photo-day" />
          </div>
          <div class="photo-actions">
            <Button type="submit" :label="t('common.save')" />
            <Button type="button" text severity="danger" :label="t('common.delete')" @click="remove" />
          </div>
        </form>
      </div>
    </Dialog>
  </div>
</template>

<style scoped lang="scss">
.photos {
  display: grid;
  gap: var(--space-3);
}

.photo-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
  gap: var(--space-1);

  button {
    padding: 0;
    background: none;
    border: 0;
    cursor: pointer;

    &:focus-visible {
      outline: 2px solid var(--p-focus-ring-color);
      outline-offset: 2px;
    }
  }

  img {
    display: block;
    width: 100%;
    aspect-ratio: 1;
    object-fit: cover;
    border-radius: var(--p-border-radius-sm);
  }
}

.photo-dialog {
  width: min(var(--dialog-width-lg), 100vw);
}

.photo-view {
  display: grid;
  gap: var(--space-4);

  > img {
    width: 100%;
    max-height: 65vh;
    object-fit: contain;
  }
}

.photo-actions {
  display: flex;
  gap: var(--space-2);
}
</style>
